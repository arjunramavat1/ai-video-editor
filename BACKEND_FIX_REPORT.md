# Backend audit & fix report

Scope: all modules under `backend/src/` — `index.js`, `utils/fileManager.js`, `routes/{project,script,media,video}.js`, `services/{scriptService,pexelsService,elevenLabsService,ffmpegService}.js`.

## Summary

| Area | Findings | Action |
|------|----------|--------|
| Server startup | `dotenv` used default cwd; `.env` missed if the process was not started from `backend/` | Load `.env` via `path.join(__dirname, '..', '.env')` |
| JSON responses | Unknown API paths hit Express default **HTML** 404; invalid JSON bodies could bypass consistent `{ success, error }` | Added JSON **404** handler + **400** for JSON parse errors in the error middleware |
| Routes | Generally consistent `{ success: true, data }` / `{ success: false, error }` | No structural change beyond script refine validation |
| Services | ElevenLabs ignored `similarityBoost` (camelCase); dead `path` import | Map camelCase; remove unused import |
| FFmpeg | Hum track was amplified again in the mix graph (`volume=0.4`); `addAudioToVideo` used `-t` and `-shortest` together; background overlay only saw `backgroundVideoPath`, not `/storage/...` URLs | Fix hum chain; drop `-shortest`; resolve safe storage URLs |
| File manager | `listProjects` sort used misleading `ta`/`tb` names (logic was already correct) | Rewrote comparator as explicit `b - a` for readability |
| Video download | Stream errors after headers could leave the client hanging | `stream.on('error', …)` with guarded JSON or `res.destroy` |

## Fixes applied (by file)

### `backend/src/index.js`

- **dotenv path**: Always resolve `backend/.env` relative to this file so `npm start` from `backend/` works regardless of shell cwd quirks.
- **404 middleware**: `res.status(404).json({ success: false, error: 'Not found' })` for any unmatched route (API-style consistency).
- **Error middleware**: If `express.json()` fails with a `SyntaxError` and `body`, respond with `{ success: false, error: 'Invalid JSON body' }` at 400.

### `backend/src/routes/script.js`

- **POST `/refine` validation**: Require `script` to be a non-null, non-array object and `instruction` to be a non-empty string (after trim). Previously `instruction: ""` passed; objects-as-array could slip through.

### `backend/src/routes/video.js`

- **GET `/download/:projectId`**: Attach `error` listener on the read stream so read failures after `access`/`stat` still fail cleanly.

### `backend/src/services/elevenLabsService.js`

- **Voice options**: `similarity_boost` now falls back to `similarityBoost` for clients that send camelCase.
- **Cleanup**: Removed unused `path` require.

### `backend/src/services/ffmpegService.js`

- **`pathFromStorageUrl`**: Maps `/storage/{videos|audio|output|temp|projects}/...` to an absolute path under the configured storage root, with `..` / absolute-escape checks via `path.relative`. Used when `backgroundVideoPath` is missing but `backgroundVideoUrl` is set (e.g. project reloaded with URL only).
- **`mixAudioForSlide`**: Removed extra `volume=0.4` on the hum branch; the hum WAV is already attenuated in the generation step—extra gain skewed the mix.
- **`addAudioToVideo`**: Removed `-shortest` when `-t` is already set to slide duration to avoid redundant/conflicting end-of-stream behavior across FFmpeg versions.
- **`assembleVideo`**: Resolves background clip via `backgroundVideoPath` **or** `pathFromStorageUrl(backgroundVideoUrl)`.

### `backend/src/utils/fileManager.js`

- **`listProjects` sort**: Same descending-by-date behavior, expressed as `date(b) - date(a)` without swapped intermediate names.

## Verification

- **FFmpeg smoke tests** (local): `renderSlide`, `mixAudioForSlide` (with and without SFX), `addAudioToVideo`, and `concatSegments` executed successfully against FFmpeg 8.0.1.
- **Syntax**: `node --check` on edited entry and service files.

## Reviewed but unchanged (no bug / acceptable)

- **Project / media / script generate routes**: JSON shape and try/catch patterns are consistent.
- **`scriptService`**: OpenAI `response_format: json_object` plus `parseScriptJson` retry path is sound.
- **`pexelsService`**: `Authorization: <key>` matches Pexels docs (not Bearer).
- **`fileManager.generatePath` / sanitization**: IDs stripped of unsafe chars align with voice filename sanitization.
- **Video assemble async job**: Response is sent before background work; errors are captured on the job object (by design).

## Known limitations (not changed)

- **`GET /storage/*`**: Missing files are still answered by `express.static` with a non-JSON 404. Only unmatched routes *above* static get the JSON 404; tuning that would require a custom static handler or mounting static after a wrapper.
- **Multer** is listed in `package.json` but not used in `backend/src/` (dependency only).

## Files touched

`backend/src/index.js`, `backend/src/routes/script.js`, `backend/src/routes/video.js`, `backend/src/services/elevenLabsService.js`, `backend/src/services/ffmpegService.js`, `backend/src/utils/fileManager.js`.
