# Frontend audit & fix report

Scope: all files under `frontend/src/` (22 source files). Build verified with `npm run build` (Vite 5).

## Critical / behavior fixes

### `/editor` without `projectId`

- **Issue:** `Route path="/editor"` rendered `EditorPage` with `useParams().projectId === undefined`, so no project loaded and the UI stayed in a broken “no project” state with no recovery path.
- **Fix:** Redirect to `/` with `replace: true` when `projectId` is missing (`EditorPage.jsx`). The app contract is editor URLs must include a project id (e.g. `/editor/proj-123`).

### Global `body { overflow: hidden }` vs projects list

- **Issue:** `index.css` forced `overflow: hidden` on `body`, so the projects grid could not scroll when there were many cards (content clipped).
- **Fix:** Default `body` uses `overflow-y: auto`, `min-height: 100vh`, and `overflow-x: hidden`. The editor sets `document.body.dataset.editorShell = 'true'` on mount and clears it on unmount; CSS uses `body[data-editor-shell='true'] { overflow: hidden; height: 100vh; }` so the full-screen editor layout stays single-viewport without breaking the home page.

### Render modal: FPS / quality not sent to API

- **Issue:** Export controls in `RenderModal.jsx` updated local state only; `startRender(project)` never forwarded them—disconnected UI from the pipeline.
- **Fix:** `assembleVideo` accepts an optional `exportOptions` object in the JSON body (`client.js`). `useRenderPipeline.startRender(project, exportOptions)` passes `{ fps, quality }`. The current Express handler only reads `project` / `projectId`; extra fields are ignored until the backend implements them, but the client is now wired consistently.

### `SlidePreview.jsx` duplicate `style` prop (React / rendering bug)

- **Issue:** The intro title `motion.div` had two `style={{ ... }}` props; the second overwrote the first, dropping `color` and breaking intended styling.
- **Fix:** Merged into a single `style` object.

### Voice select: empty options + wrong API base for audio

- **Issue:** With `voices.length === 0`, a controlled `<select value={voiceId}>` had no `<option>` values, which is invalid and triggers React warnings. Voice panel also duplicated `VITE_API_URL` fallback instead of the shared client base URL.
- **Fix:** Placeholder option “Loading voices…”, `disabled={voices.length === 0}`, and audio `src` uses `api.baseURL` (`VoiceoverPanel.jsx`).

### Properties panel: duration field and relative audio URLs

- **Issue:** Clearing or invalid numeric input produced `NaN` durations. Audio used `import.meta.env.VITE_API_URL` inline instead of the same origin as Axios.
- **Fix:** Controlled duration with `Number.isFinite` checks, `min={1}`, and `api.baseURL` for non-absolute URLs (`PropertiesPanel.jsx`).

## Dark theme & UI consistency

- **`index.css`:** `html { color-scheme: dark; }` for native controls; shared `.input-dark` utility for inputs (background/border/text/focus ring from CSS variables).
- **`SlidePreview.jsx`:** Preview backgrounds and body text use `var(--bg-primary)`, `var(--bg-card)`, `var(--text-primary)`, `var(--text-secondary)` so the canvas tracks theme tokens.
- **`ProjectsPage.jsx`, `Toolbar.jsx`, `EditorPage.jsx`, `VideoCanvas.jsx`, `AIPanel/index.jsx`:** Replaced or supplemented hardcoded grays with `var(--border)`, `var(--text-primary|secondary|muted)`, `var(--accent)` where it improved parity with `.cursorrules` (#0D0D1A / #111127 / #1E1E3F / #7C3AED).
- **`ErrorBoundary.jsx`:** Error panel uses explicit dark-friendly colors while staying readable on the app background.
- **`MediaFetcher.jsx`:** Search button uses accent background with `text-white` and disabled opacity for contrast.

## Minor / parity fixes

- **`Timeline.jsx`:** “Add slide” dropdown now includes **Fact**, matching `PropertiesPanel` / `SlidePreview` support for `type === 'fact'`.

## Files touched

| File | Changes |
|------|--------|
| `index.css` | Scroll behavior, `color-scheme`, editor shell attribute, `.input-dark` |
| `pages/EditorPage.jsx` | Editor shell flag on `body`, redirect if no `projectId`, theme text color |
| `pages/ProjectsPage.jsx` | Theme tokens, modal/input styling, card borders |
| `api/client.js` | `assembleVideo` optional `exportOptions` in body |
| `hooks/useRenderPipeline.js` | Pass `exportOptions` to assemble; JSDoc |
| `components/RenderModal.jsx` | Pass fps/quality into `startRender` |
| `components/Editor/VideoCanvas.jsx` | Border/text via CSS variables |
| `components/Editor/SlidePreview.jsx` | Theme variables; merged duplicate `style` |
| `components/Editor/PropertiesPanel.jsx` | Empty state panel styling, duration input, audio URL |
| `components/Editor/Toolbar.jsx` | Primary text color for icons/labels |
| `components/Editor/Timeline.jsx` | Fact slide type in add dropdown |
| `components/AIPanel/index.jsx` | Tab + aside borders use `var(--border)` |
| `components/AIPanel/VoiceoverPanel.jsx` | Voice select loading state, `api.baseURL` for audio |
| `components/AIPanel/MediaFetcher.jsx` | Search button contrast |
| `components/common/ErrorBoundary.jsx` | Dark-theme-friendly error surface |

## Not changed (intentional)

- **Keyboard Space for play:** Still only toggles when `event.target === document.body` (`EditorPage.jsx`) so typing in inputs does not trigger playback.
- **Backend render options:** Server does not yet read `exportOptions`; no backend changes in this pass.

## Verification

- `cd frontend && npm run build` — **success** (no compile errors).
