# UI/UX + Feature Update — What Changed

This package contains **only the new or modified files**. Copy each one into
the matching path inside your existing `urban-orchestration-project` folder,
overwriting the old version. Nothing else in your project needs to change —
no database migration, no schema changes.

---

## 1. Modern visual redesign (blue SaaS theme, replaces the green/teal look)

**Modified:**
- `frontend/src/styles/index.css` — completely rewritten. New color palette
  (blue/indigo primary, cyan accent), Inter font, gradient buttons, softer
  shadows, hover-lift cards, gradient sidebar, animated spinner.
- `frontend/src/components/Navbar.jsx` — rebuilt as a dark gradient sidebar
  with `lucide-react` icons next to every link, a logo badge, and a styled
  role pill under the user's name.
- `frontend/src/components/StatCard.jsx` — now accepts an optional `icon`
  prop (an icon badge next to the number).
- `frontend/src/pages/Login.jsx` and `frontend/src/pages/Register.jsx` —
  fully rebuilt as a split-screen hero layout (dark gradient hero panel with
  headline/stats on the left, the form on the right), matching the reference
  screenshot's visual language.
- `frontend/src/pages/CitizenDashboard.jsx`, `AuthorityDashboard.jsx`,
  `AdminDashboard.jsx`, `GISDashboard.jsx`, `Analytics.jsx` — small edits
  adding icons to their stat cards (no logic changes).

**New dependency:** `lucide-react` (icon library) added to
`frontend/package.json`. **You must run `npm install` again** after copying
the new `package.json` in, or the icons won't resolve.

---

## 2. Map location search bar (fixes "hard to find my area")

**Modified:** `frontend/src/components/LocationPicker.jsx` — completely
rebuilt. It now has a search box floating over the map. Type a street name,
landmark, or area — it queries **OpenStreetMap's free Nominatim geocoding
API** (no API key, no cost) and shows matching results in a dropdown.
Clicking a result flies the map to that location and drops the pin
automatically. You can still click anywhere on the map manually, exactly
like before.

Used by: `SubmitComplaint.jsx` (complaint location) and
`InfrastructureManagement.jsx` (asset location) — no changes needed in
those files for this part, since they just import `LocationPicker`.

**Note for later/production use:** Nominatim's free tier is meant for
light/demo usage (roughly 1 request/second, no bulk use). If you deploy this
for real, swap the fetch URL inside `LocationPicker.jsx` for a paid
geocoding provider (Mapbox, Google Places, LocationIQ) — the rest of the
component (dropdown, fly-to, marker) doesn't need to change.

---

## 3. Real file upload instead of pasting an image URL

This was the bigger change — it touches both backend and frontend.

### Backend (new + modified)

**New file:** `backend/app/routers/uploads.py` — a new endpoint,
`POST /api/uploads`, that accepts a JPG/PNG/WEBP/GIF/PDF file (max 8MB by
default), saves it to a local `backend/uploads/` folder with a random
filename, and returns a URL like `/uploads/<random-id>.jpg`.

**New folder:** `backend/uploads/` (with a placeholder `.gitkeep`) — this is
where uploaded files are actually stored on disk. It's created
automatically on server startup if missing, so you don't strictly need to
create it yourself, but it's included so the folder exists from the start.

**Modified:** `backend/app/config.py` — added two new settings:
`UPLOAD_DIR` (default `./uploads`) and `MAX_UPLOAD_MB` (default `8`). You
can override either in your `.env` file if you want, but you don't have to.

**Modified:** `backend/app/main.py` — three changes:
1. Imports and registers the new `uploads` router.
2. Mounts `backend/uploads/` as a static file server at `/uploads`, so a
   file saved as `backend/uploads/abc123.jpg` becomes reachable at
   `http://localhost:8000/uploads/abc123.jpg`.
3. Ensures the upload directory exists on startup.

**No `requirements.txt` change needed** — file upload uses `python-multipart`,
which was already in your `requirements.txt` from the original build (FastAPI
needs it for any file upload, and it was already there for form handling).

**No database/schema change needed** — the existing `complaints.image_url`
column (`VARCHAR(500)`) is more than long enough to hold a path like
`/uploads/3f9c2a1b8e4d4c1a9b0e2f7a6d5c8b91.jpg`.

### Frontend (new + modified)

**New file:** `frontend/src/components/ImageUpload.jsx` — a drag-and-drop /
click-to-browse upload box. Handles the upload automatically the moment a
file is selected, shows a thumbnail preview for images (or a document icon
for PDFs), shows an uploading progress bar, and lets the user remove/replace
the file before submitting the complaint.

**Modified:** `frontend/src/api/api.js` — two additions:
- `uploadFile(file)` — posts the file to `/api/uploads` as
  `multipart/form-data`.
- `resolveFileUrl(url)` — since uploaded files live on the **backend**
  (port 8000) but the frontend runs on a different port (5173), this turns
  a relative path like `/uploads/abc.jpg` into a full URL the browser can
  actually load. Old-style pasted `https://...` links (if any exist from
  before this update) still work unchanged.

**Modified:** `frontend/src/pages/SubmitComplaint.jsx` — the "Image URL"
text field is gone. In its place is the new `<ImageUpload />` component.
The complaint submission payload now sends the server-generated URL instead
of a user-typed one.

**Modified:** `frontend/src/pages/ComplaintDetails.jsx` — now uses
`resolveFileUrl()` when displaying an attached file, and shows a "View
attached PDF" button instead of trying to render a PDF as an `<img>`.

---

## Setup steps to apply this update

```powershell
# 1. Copy every file listed above into your existing project,
#    overwriting the old versions (same relative paths).

# 2. Backend: no new pip packages needed, just restart the server
cd backend
# (venv should already be active)
uvicorn app.main:app --reload --port 8000

# 3. Frontend: install the new icon library, then restart
cd frontend
npm install
npm run dev
```

That's it — no database migration, no `.env` changes required (though you
can tweak `MAX_UPLOAD_MB` in `backend/.env` if you want a different file
size limit).

---

## Full list of files in this package

```
backend/app/config.py                       (modified)
backend/app/main.py                         (modified)
backend/app/routers/uploads.py              (new)
backend/uploads/.gitkeep                    (new — empty placeholder folder)
frontend/package.json                       (modified)
frontend/src/api/api.js                     (modified)
frontend/src/styles/index.css               (modified)
frontend/src/components/Navbar.jsx          (modified)
frontend/src/components/StatCard.jsx        (modified)
frontend/src/components/LocationPicker.jsx  (modified)
frontend/src/components/ImageUpload.jsx     (new)
frontend/src/pages/Login.jsx                (modified)
frontend/src/pages/Register.jsx             (modified)
frontend/src/pages/SubmitComplaint.jsx      (modified)
frontend/src/pages/ComplaintDetails.jsx     (modified)
frontend/src/pages/CitizenDashboard.jsx     (modified)
frontend/src/pages/AuthorityDashboard.jsx   (modified)
frontend/src/pages/AdminDashboard.jsx       (modified)
frontend/src/pages/GISDashboard.jsx         (modified)
frontend/src/pages/Analytics.jsx            (modified)
```

Both `npm run build` (frontend) and `python -m py_compile` (backend) were
run against this exact set of files before packaging, with no errors.
