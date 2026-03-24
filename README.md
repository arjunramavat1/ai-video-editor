# AI Video Editor

Local-first AI-assisted video editor: generate scripts (OpenAI), stock video (Pexels), voiceovers (ElevenLabs), and render MP4s with FFmpeg. All assets stay on disk under `backend/storage/`.

## Quick Start

1. Clone or copy this repo.
2. Copy `backend/.env` and set real API keys (see below).
3. **Backend:** `cd backend && npm install && npm run dev`
4. **Frontend:** `cd frontend && npm install && npm run dev`
5. Open [http://localhost:5173](http://localhost:5173)

Requires **FFmpeg** on your `PATH`. On macOS with Homebrew: `brew install ffmpeg`.

Rendering uses **Sharp** to rasterize slide SVGs so text works even when FFmpeg is built without `drawtext` (no libfreetype).

## Required API Keys

| Service    | Where to get a key        |
|-----------|----------------------------|
| OpenAI    | [platform.openai.com](https://platform.openai.com) |
| Pexels    | [pexels.com/api](https://www.pexels.com/api/) (free) |
| ElevenLabs| [elevenlabs.io](https://elevenlabs.io) (free tier) |

Set them in `backend/.env` as `OPENAI_API_KEY`, `PEXELS_API_KEY`, and `ELEVENLABS_API_KEY`.

## Storage

Everything is written under `backend/storage/`:

- `projects/` — JSON projects  
- `videos/` — downloaded Pexels clips  
- `audio/` — generated MP3s  
- `output/` — final MP4s  
- `temp/` — render scratch (cleaned after jobs)

No cloud storage is required for Phase 1.

## Phase 1 Features

- Project save/load/delete (local JSON)
- AI script generation and refine (JSON slide model)
- Pexels search + download with Socket.io download progress
- ElevenLabs TTS per slide or batch
- Timeline with drag-reorder, duration resize, playhead
- Properties panel, AI panel (Script / Media / Voice)
- FFmpeg pipeline: SVG slides → H.264 + AAC, SFX mix, concat, optional background video
- Render modal with progress (HTTP poll + Socket.io)
- Projects home page + editor routes (`/`, `/editor`, `/editor/:projectId`)

## Scripts

| Directory | Command   | Description        |
|-----------|-----------|--------------------|
| `backend` | `npm run dev`  | API + Socket.io (nodemon) |
| `backend` | `npm start`    | Production `node` |
| `frontend`| `npm run dev`  | Vite dev server   |
| `frontend`| `npm run build`| Production build  |
