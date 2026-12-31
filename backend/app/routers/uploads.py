"""File upload endpoint.

Lets citizens attach a photo (or a PDF, e.g. a scanned document) to a
complaint by uploading the actual file, instead of having to host it
somewhere else and paste a link. Uploaded files are saved to a local
`uploads/` directory and served back as static files at `/uploads/<name>`,
so the returned URL can be stored directly in `complaints.image_url` and
rendered by the frontend with a plain <img>/<a> tag.
"""
import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from app.config import settings
from app.utils.security import get_current_user
from app import models

router = APIRouter(prefix="/api/uploads", tags=["File Uploads"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf"}
ALLOWED_CONTENT_TYPES = {
    "image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf",
}


@router.post("")
async def upload_file(
    file: UploadFile = File(...),
    _user: models.User = Depends(get_current_user),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS or file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG, WEBP, GIF, or PDF files are allowed.",
        )

    contents = await file.read()
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if len(contents) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Maximum size is {settings.MAX_UPLOAD_MB} MB.",
        )

    filename = f"{uuid.uuid4().hex}{ext}"
    dest_path = os.path.join(settings.UPLOAD_DIR, filename)
    with open(dest_path, "wb") as f:
        f.write(contents)

    return {
        "url": f"/uploads/{filename}",
        "filename": file.filename,
        "content_type": file.content_type,
        "size_bytes": len(contents),
    }
