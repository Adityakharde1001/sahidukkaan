"use client";

import { useState, useRef, ChangeEvent, DragEvent } from "react";
import type { BusinessPhoto } from "@/types/business";
import {
  resolveMediaUrl,
  uploadBusinessPhotos,
  deleteBusinessPhoto,
  setPrimaryBusinessPhoto,
} from "@/lib/api";
import "./business-photos.css";

interface BusinessPhotoManagerProps {
  businessId: string;
  businessName: string;
  initialPhotos: BusinessPhoto[];
  isOpen: boolean;
  onClose: () => void;
  onPhotosUpdated: (photos: BusinessPhoto[]) => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export default function BusinessPhotoManager({
  businessId,
  businessName,
  initialPhotos = [],
  isOpen,
  onClose,
  onPhotosUpdated,
}: BusinessPhotoManagerProps) {
  const [photos, setPhotos] = useState<BusinessPhoto[]>(initialPhotos);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  function showMessage(text: string, type: "success" | "error") {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  }

  function handleFileSelect(files: FileList | null) {
    if (!files || files.length === 0) return;

    const validFiles: File[] = [];
    const validPreviews: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      if (!file.type.startsWith("image/")) {
        showMessage(`Skipped ${file.name}: only image files are accepted.`, "error");
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        showMessage(`Skipped ${file.name}: file exceeds 5MB limit.`, "error");
        continue;
      }

      validFiles.push(file);
      validPreviews.push(URL.createObjectURL(file));
    }

    setSelectedFiles((prev) => [...prev, ...validFiles]);
    setPreviewUrls((prev) => [...prev, ...validPreviews]);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files);
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave() {
    setIsDragging(false);
  }

  function removePreview(index: number) {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  }

  function cancelUpload() {
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    setSelectedFiles([]);
    setPreviewUrls([]);
  }

  async function handleUploadSubmit() {
    if (selectedFiles.length === 0) return;

    const token = localStorage.getItem("sahidukkaan_token");
    if (!token) {
      showMessage("Please log in to upload photos.", "error");
      return;
    }

    setUploading(true);

    try {
      const createdPhotos = await uploadBusinessPhotos(businessId, selectedFiles, token);
      const updatedList = [...photos, ...createdPhotos];
      setPhotos(updatedList);
      onPhotosUpdated(updatedList);
      cancelUpload();
      showMessage(`Successfully uploaded ${createdPhotos.length} photo(s).`, "success");
    } catch (err: unknown) {
      showMessage(err instanceof Error ? err.message : "Failed to upload photos", "error");
    } finally {
      setUploading(false);
    }
  }

  async function handleSetPrimary(photoId: string) {
    const token = localStorage.getItem("sahidukkaan_token");
    if (!token) {
      showMessage("Please log in to manage photos.", "error");
      return;
    }

    setActionLoadingId(photoId);

    try {
      const updated = await setPrimaryBusinessPhoto(businessId, photoId, token);
      const updatedList = photos.map((p) => ({
        ...p,
        isPrimary: p.id === updated.id,
      }));
      setPhotos(updatedList);
      onPhotosUpdated(updatedList);
      showMessage("Primary photo updated.", "success");
    } catch (err: unknown) {
      showMessage(err instanceof Error ? err.message : "Failed to set primary photo", "error");
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleDelete(photoId: string) {
    if (!confirm("Are you sure you want to delete this photo?")) return;

    const token = localStorage.getItem("sahidukkaan_token");
    if (!token) {
      showMessage("Please log in to delete photos.", "error");
      return;
    }

    setActionLoadingId(photoId);

    try {
      await deleteBusinessPhoto(businessId, photoId, token);
      const updatedList = photos.filter((p) => p.id !== photoId);
      // If primary was deleted and other photos remain, mark first as primary
      if (photos.find((p) => p.id === photoId)?.isPrimary && updatedList.length > 0) {
        updatedList[0].isPrimary = true;
      }
      setPhotos(updatedList);
      onPhotosUpdated(updatedList);
      showMessage("Photo removed.", "success");
    } catch (err: unknown) {
      showMessage(err instanceof Error ? err.message : "Failed to delete photo", "error");
    } finally {
      setActionLoadingId(null);
    }
  }

  return (
    <div className="photo-manager-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="photo-manager-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="photo-manager-header">
          <div>
            <h2>Manage Photos</h2>
            <p>{businessName} · Photo Gallery & Visual Presence</p>
          </div>
          <button
            type="button"
            className="btn-close-modal"
            onClick={onClose}
            aria-label="Close photo manager"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="photo-manager-body">
          {message && (
            <div className={`photo-manager-toast ${message.type}`} role="alert">
              {message.text}
            </div>
          )}

          {/* Upload Dropzone */}
          <div
            className={`photo-dropzone ${isDragging ? "is-dragging" : ""}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="dropzone-icon">📷</div>
            <div className="dropzone-text">
              <strong>Drag and drop images here, or click to browse</strong>
              <span>Supports JPEG, PNG, WebP, AVIF up to 5MB each</span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden-file-input"
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                handleFileSelect(e.target.files);
                if (e.target) e.target.value = "";
              }}
            />
          </div>

          {/* Upload Preview Tray */}
          {previewUrls.length > 0 && (
            <div className="upload-preview-tray">
              <div className="preview-grid">
                {previewUrls.map((url, i) => (
                  <div key={i} className="preview-thumb-box">
                    <img src={url} alt={`Preview ${i + 1}`} />
                    <button
                      type="button"
                      className="btn-remove-preview"
                      onClick={() => removePreview(i)}
                      aria-label="Remove preview"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <div className="upload-actions-bar">
                <button
                  type="button"
                  className="btn-upload-submit"
                  disabled={uploading}
                  onClick={handleUploadSubmit}
                >
                  {uploading
                    ? "Uploading photos..."
                    : `Upload ${selectedFiles.length} photo(s)`}
                </button>
                <button
                  type="button"
                  className="btn-cancel-upload"
                  onClick={cancelUpload}
                  disabled={uploading}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Existing Photos Gallery */}
          <div className="existing-photos-section">
            <h3>Current Gallery ({photos.length})</h3>

            {photos.length === 0 ? (
              <p style={{ color: "var(--muted)", fontSize: 14 }}>
                No photos uploaded yet. Upload high-resolution photos of your storefront, interiors, menus, or products.
              </p>
            ) : (
              <div className="photos-manager-grid">
                {photos.map((photo) => {
                  const isBusy = actionLoadingId === photo.id;

                  return (
                    <div
                      key={photo.id}
                      className={`photo-manager-card ${photo.isPrimary ? "is-primary" : ""}`}
                    >
                      <div className="photo-manager-card-img">
                        <img src={resolveMediaUrl(photo.url)} alt={photo.caption || "Business photo"} />
                        {photo.isPrimary && (
                          <span className="primary-indicator-badge">★ Primary</span>
                        )}
                      </div>

                      <div className="photo-card-actions">
                        {!photo.isPrimary ? (
                          <button
                            type="button"
                            className="btn-set-primary"
                            disabled={isBusy}
                            onClick={() => handleSetPrimary(photo.id)}
                          >
                            Set Primary
                          </button>
                        ) : (
                          <span style={{ fontSize: 11, fontWeight: 700, color: "#70731e" }}>
                            Main Photo
                          </span>
                        )}

                        <button
                          type="button"
                          className="btn-delete-photo"
                          disabled={isBusy}
                          onClick={() => handleDelete(photo.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

