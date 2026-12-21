import multer from "multer";
import { AppError } from "../utils/AppError";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024; // 10 MB

const storage = multer.memoryStorage();

export const uploadPhotosMiddleware = multer({
  storage,
  limits: {
    fileSize: MAX_PHOTO_SIZE,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        AppError.badRequest(
          `Invalid file format: ${file.mimetype}. Only JPEG, PNG, WebP and AVIF images are permitted.`,
          "INVALID_IMAGE_FORMAT"
        )
      );
    }
  },
});

export const uploadDocumentMiddleware = multer({
  storage,
  limits: {
    fileSize: MAX_DOCUMENT_SIZE,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_DOCUMENT_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        AppError.badRequest(
          `Invalid document format: ${file.mimetype}. Only PDF, JPEG, PNG, and WebP files are permitted.`,
          "INVALID_DOCUMENT_FORMAT"
        )
      );
    }
  },
});
