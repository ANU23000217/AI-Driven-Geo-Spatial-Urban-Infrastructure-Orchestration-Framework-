import React, { useRef, useState } from "react";
import { UploadCloud, FileText, X, Loader2 } from "lucide-react";
import { uploadFile } from "../api/api";

const ACCEPTED = ".jpg,.jpeg,.png,.webp,.gif,.pdf";
const MAX_MB = 8;

/**
 * Drag-and-drop / click-to-browse uploader for complaint attachments.
 * Accepts JPG/PNG/WEBP/GIF/PDF, uploads immediately to the backend
 * (POST /api/uploads), and reports the resulting server URL back to the
 * parent via onUploaded(url). This replaces the old "paste an image URL"
 * text field so citizens don't need to host photos themselves (e.g. on
 * Google Drive) before filing a complaint.
 */
export default function ImageUpload({ onUploaded, initialUrl = null }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState(null); // { name, type, previewUrl, serverUrl }
  const [existingUrl, setExistingUrl] = useState(initialUrl);

  const isImage = (name) => /\.(jpg|jpeg|png|webp|gif)$/i.test(name);

  const handleFiles = async (fileList) => {
    const f = fileList[0];
    if (!f) return;
    setError("");

    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`File too large — max ${MAX_MB}MB.`);
      return;
    }
    if (!isImage(f.name) && !/\.pdf$/i.test(f.name)) {
      setError("Only JPG, PNG, WEBP, GIF, or PDF files are allowed.");
      return;
    }

    const previewUrl = isImage(f.name) ? URL.createObjectURL(f) : null;
    setFile({ name: f.name, previewUrl, serverUrl: null });
    setExistingUrl(null);
    setUploading(true);

    try {
      const res = await uploadFile(f);
      setFile((prev) => ({ ...prev, serverUrl: res.data.url }));
      onUploaded(res.data.url);
    } catch (err) {
      setError(err.response?.data?.detail || "Upload failed. Please try again.");
      setFile(null);
      onUploaded(null);
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = () => {
    setFile(null);
    setExistingUrl(null);
    setError("");
    onUploaded(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const activeName = file?.name || (existingUrl ? existingUrl.split("/").pop() : null);
  const activePreview = file?.previewUrl || (existingUrl && isImage(existingUrl) ? existingUrl : null);
  const showPreview = activeName;

  if (showPreview) {
    return (
      <div className="upload-preview">
        {activePreview ? (
          <img src={activePreview} alt="attachment preview" />
        ) : (
          <div className="file-icon"><FileText size={22} /></div>
        )}
        <div className="file-meta">
          <div className="file-name">{activeName}</div>
          {uploading ? (
            <>
              Uploading...
              <div className="upload-progress-track"><div className="upload-progress-fill" style={{ width: "70%" }} /></div>
            </>
          ) : (
            "Attached to this complaint"
          )}
        </div>
        <button type="button" className="btn btn-sm btn-secondary" onClick={handleRemove}>
          <X size={14} />
        </button>
      </div>
    );
  }

  return (
    <div>
      <div
        className={`upload-dropzone${dragging ? " dragging" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        {uploading ? (
          <Loader2 size={26} className="spin upload-icon" />
        ) : (
          <UploadCloud size={26} className="upload-icon" />
        )}
        <div className="upload-text">Click to upload or drag & drop</div>
        <div className="upload-hint">JPG, PNG, WEBP, GIF, or PDF — max {MAX_MB}MB</div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED}
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>
      {error && <div className="auth-error" style={{ marginTop: 10 }}>{error}</div>}
    </div>
  );
}
