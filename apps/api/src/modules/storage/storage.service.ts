import fs from "fs";
import path from "path";
import crypto from "crypto";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";

export interface StorageProvider {
  uploadFile(file: Express.Multer.File, folder: string): Promise<string>;
  deleteFile(fileUrl: string): Promise<void>;
}

export function detectValidatedExtension(buffer: Buffer, allowPdf = true): string {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return ".jpg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return ".png";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return ".webp";
  }
  if (allowPdf && buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return ".pdf";
  }
  throw AppError.badRequest(
    allowPdf
      ? "Uploaded file content must be a valid JPG, PNG, WEBP, or PDF file."
      : "Uploaded photo content must be a valid JPG, PNG, or WEBP image.",
    "INVALID_FILE_CONTENT"
  );
}

function buildObjectKey(file: Express.Multer.File, folder: string): string {
  const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, "").replace(/^\/+|\/+$/g, "") || "uploads";
  const allowPdf = !safeFolder.includes("photo");
  const ext = detectValidatedExtension(file.buffer, allowPdf);
  const randomSuffix = crypto.randomBytes(8).toString("hex");
  return `${safeFolder}/${Date.now()}-${randomSuffix}${ext}`;
}

/**
 * Local Disk Persistent Storage Provider.
 * Stores files on a persistent volume and serves them via Express /uploads mount.
 */
export class LocalStorageProvider implements StorageProvider {
  private baseDir: string;

  constructor(baseDirOverride?: string) {
    this.baseDir = baseDirOverride
      ? path.resolve(baseDirOverride)
      : env.UPLOADS_DIR
      ? path.resolve(env.UPLOADS_DIR)
      : path.resolve(process.cwd(), "uploads");

    if (!fs.existsSync(this.baseDir)) {
      fs.mkdirSync(this.baseDir, { recursive: true });
    }
  }

  async uploadFile(file: Express.Multer.File, folder: string): Promise<string> {
    const key = buildObjectKey(file, folder);
    const destinationPath = path.join(this.baseDir, key);
    const targetDir = path.dirname(destinationPath);

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    if (file.buffer) {
      await fs.promises.writeFile(destinationPath, file.buffer);
    } else if (file.path) {
      await fs.promises.copyFile(file.path, destinationPath);
    } else {
      throw AppError.badRequest("No file content received for storage", "EMPTY_FILE");
    }

    const cleanBaseUrl = env.API_BASE_URL.replace(/\/+$/, "");
    return `${cleanBaseUrl}/uploads/${key.replace(/\\/g, "/")}`;
  }

  async deleteFile(fileUrl: string): Promise<void> {
    try {
      const urlObj = new URL(fileUrl, "http://localhost:4000");
      const pathname = urlObj.pathname;
      const prefix = "/uploads/";

      if (pathname.startsWith(prefix)) {
        const relativePath = pathname.slice(prefix.length);
        const fullPath = path.resolve(this.baseDir, relativePath);
        if (fullPath.startsWith(this.baseDir) && fs.existsSync(fullPath)) {
          await fs.promises.unlink(fullPath);
        }
      }
    } catch {
      // Ignore cleanup errors for external or already-deleted paths
    }
  }
}

export interface S3StorageConfig {
  bucket?: string;
  region?: string;
  endpoint?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  publicUrl?: string;
  client?: S3Client;
}

/**
 * S3-Compatible Cloud Object Storage Provider (AWS S3, Cloudflare R2, MinIO, GCS Interop).
 * Fails loudly when STORAGE_DRIVER="s3" is enabled without complete credentials.
 */
export class S3StorageProvider implements StorageProvider {
  private bucket: string;
  private region: string;
  private endpoint?: string;
  private publicUrl?: string;
  private client: S3Client;

  constructor(config: S3StorageConfig = {}) {
    const bucket = config.bucket ?? env.S3_BUCKET;
    const accessKeyId = config.accessKeyId ?? env.S3_ACCESS_KEY_ID;
    const secretAccessKey = config.secretAccessKey ?? env.S3_SECRET_ACCESS_KEY;

    if (!bucket || !accessKeyId || !secretAccessKey) {
      throw new AppError(
        "S3 storage driver is selected, but S3_BUCKET, S3_ACCESS_KEY_ID, or S3_SECRET_ACCESS_KEY is missing.",
        500,
        "S3_CONFIG_MISSING"
      );
    }

    this.bucket = bucket;
    this.region = config.region ?? env.S3_REGION ?? "ap-south-1";
    this.endpoint = config.endpoint ?? env.S3_ENDPOINT;
    this.publicUrl = config.publicUrl ?? env.S3_PUBLIC_URL;

    this.client =
      config.client ??
      new S3Client({
        region: this.region,
        ...(this.endpoint ? { endpoint: this.endpoint, forcePathStyle: true } : {}),
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
  }

  private buildPublicUrl(key: string): string {
    if (this.publicUrl) {
      return `${this.publicUrl.replace(/\/+$/, "")}/${key}`;
    }
    if (this.endpoint) {
      return `${this.endpoint.replace(/\/+$/, "")}/${this.bucket}/${key}`;
    }
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  private extractKey(fileUrl: string): string | null {
    try {
      const parsed = new URL(fileUrl);
      let rawPath = parsed.pathname.replace(/^\/+/, "");
      if (rawPath.startsWith(`${this.bucket}/`)) {
        rawPath = rawPath.slice(this.bucket.length + 1);
      }
      return rawPath || null;
    } catch {
      return null;
    }
  }

  async uploadFile(file: Express.Multer.File, folder: string): Promise<string> {
    if (!file.buffer) {
      throw AppError.badRequest("Uploaded file buffer is missing", "EMPTY_FILE");
    }

    const key = buildObjectKey(file, folder);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype || "application/octet-stream",
      })
    );

    return this.buildPublicUrl(key);
  }

  async deleteFile(fileUrl: string): Promise<void> {
    const key = this.extractKey(fileUrl);
    if (!key) return;
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      })
    );
  }
}

export function createStorageProvider(driver = env.STORAGE_DRIVER): StorageProvider {
  if (driver === "s3") {
    return new S3StorageProvider();
  }
  return new LocalStorageProvider();
}

export const storageProvider: StorageProvider = createStorageProvider();
