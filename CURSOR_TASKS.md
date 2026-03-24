# CURSOR AUTONOMOUS TASK RUNNER
# ================================================
# Cursor Agent: Read this file → find first [ ] task → complete it → mark [x] → repeat
# DO NOT skip tasks. DO NOT reorder tasks. Dependencies are sequential.
# ================================================

## HOW TO START (say this to Cursor):
## "Read CURSOR_TASKS.md and start executing tasks from the beginning. 
##  Complete each task fully, mark it done, then move to the next automatically."

---

## PHASE 1 — BACKEND FOUNDATION

### TASK-001 [x] — Project Scaffolding
**Goal:** Create complete folder structure and install dependencies

**Steps:**
1. Create these folders:
   ```
   ai-video-editor/
   ├── backend/src/{routes,services,utils}/
   ├── backend/storage/{projects,videos,audio,output,temp}/
   ├── frontend/src/{components/{Editor,AIPanel,Animations,common},store,hooks,api}/
   ```

2. Create `backend/package.json`:
   ```json
   {
     "name": "ai-video-editor-backend",
     "version": "1.0.0",
     "main": "src/index.js",
     "scripts": {
       "dev": "nodemon src/index.js",
       "start": "node src/index.js"
     },
     "dependencies": {
       "express": "^4.18.2",
       "cors": "^2.8.5",
       "dotenv": "^16.3.1",
       "fluent-ffmpeg": "^2.1.2",
       "axios": "^1.6.0",
       "multer": "^1.4.5-lts.1",
       "uuid": "^9.0.0",
       "socket.io": "^4.6.1"
     },
     "devDependencies": {
       "nodemon": "^3.0.1"
     }
   }
   ```

3. Create `frontend/package.json`:
   ```json
   {
     "name": "ai-video-editor-frontend",
     "version": "1.0.0",
     "scripts": {
       "dev": "vite",
       "build": "vite build",
       "preview": "vite preview"
     },
     "dependencies": {
       "react": "^18.2.0",
       "react-dom": "^18.2.0",
       "axios": "^1.6.0",
       "zustand": "^4.4.6",
       "@dnd-kit/core": "^6.1.0",
       "@dnd-kit/sortable": "^8.0.0",
       "framer-motion": "^10.16.4",
       "lucide-react": "^0.294.0",
       "react-player": "^2.13.0",
       "socket.io-client": "^4.6.1"
     },
     "devDependencies": {
       "@vitejs/plugin-react": "^4.2.0",
       "vite": "^5.0.0",
       "tailwindcss": "^3.3.5",
       "autoprefixer": "^10.4.16",
       "postcss": "^8.4.31"
     }
   }
   ```

4. Create `backend/.env`:
   ```
   PORT=3001
   OPENAI_API_KEY=your_key_here
   PEXELS_API_KEY=your_key_here
   ELEVENLABS_API_KEY=your_key_here
   STORAGE_PATH=./storage
   FONT_PATH=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
   ```

5. Create `frontend/vite.config.js` with React plugin
6. Create `frontend/tailwind.config.js` with dark theme content paths
7. Create `frontend/index.html` base template
8. Create `frontend/postcss.config.js`

**Done when:** All folders and config files exist

---

### TASK-002 [x] — Backend File Manager & Server

**Goal:** Express server + local storage utility

**Create `backend/src/utils/fileManager.js`:**
```javascript
// Manages all local file operations (replaces S3)
// Functions needed:
// - ensureDirectories() → creates all storage subdirs
// - saveProject(id, data) → saves to storage/projects/{id}.json
// - loadProject(id) → reads storage/projects/{id}.json
// - listProjects() → returns all project JSONs sorted by date
// - deleteProject(id) → removes project file
// - generatePath(type, filename) → returns correct storage path
//   type can be: 'projects' | 'videos' | 'audio' | 'output' | 'temp'
// - getStats() → { totalProjects, totalVideos, diskUsageMB }
// Use fs/promises throughout, path.join for paths
// STORAGE_PATH comes from process.env.STORAGE_PATH
```

**Create `backend/src/index.js`:**
```javascript
// Express server setup:
// - dotenv config at top
// - cors for localhost:5173
// - socket.io attached to server
// - serve /storage as static files at /storage route
// - mount routes: /api/project, /api/script, /api/media, /api/video
// - global error handler middleware
// - on startup: call fileManager.ensureDirectories()
// - listen on PORT, log startup message with URLs
// Export: { app, io } for use in routes
```

**Create `backend/src/routes/project.js`:**
```javascript
// POST /api/project/save     → save full project JSON
// GET  /api/project/list     → list all saved projects (id, title, createdAt, slideCount)
// GET  /api/project/:id      → load single project
// DELETE /api/project/:id   → delete project
// All use fileManager functions
```

**Done when:** Server starts on 3001, /api/project routes return JSON

---

### TASK-003 [x] — Script Generator Service (ChatGPT)

**Goal:** Generate YouTube video scripts using OpenAI API

**Create `backend/src/services/scriptService.js`:**

Full implementation with:
- `generateScript(topic, options)` function
- Calls OpenAI API: POST https://api.openai.com/v1/chat/completions
- Model: gpt-4o-mini (cheaper, fast enough)
- System prompt (write this carefully):
  ```
  You are a professional YouTube script writer specializing in tech/AI content.
  Generate a complete video script as a JSON object.
  Return ONLY valid JSON, no markdown, no explanation.
  
  JSON Schema:
  {
    "title": "video title",
    "totalDuration": number (seconds),
    "slides": [
      {
        "id": "uuid",
        "type": "intro|tool|list|fact|outro",
        "order": number,
        "duration": number,
        "content": {
          "title": "string",
          "subtitle": "string (optional)",
          "toolName": "string (for tool type)",
          "category": "string (for tool type)",
          "desc1": "string (for tool type)",
          "desc2": "string (for tool type)",
          "icon": "single capital letter",
          "accentColor": "#hexcolor",
          "points": ["string"] (for list type)
        },
        "animations": { "in": "fadeSlideUp|slideFromLeft|slideFromRight|zoomIn|fadeIn", "out": "fadeOut|slideToLeft|zoomOut" },
        "soundFX": { "onEnter": "whoosh|swipe|pop|ding|null", "onTitle": "pop|ding|null" },
        "narration": "full voiceover text for this slide"
      }
    ],
    "keywords": ["keyword1", "keyword2"] (for Pexels search)
  }
  
  Rules:
  - Always start with intro slide, end with outro slide
  - Tool type slides: use different accentColor for each
  - narration: natural speaking voice, 150-180 words per minute rate
  - Total slides: 5-10 depending on duration
  - Make content engaging, use power words
  ```
- Parse response JSON carefully
- If JSON parse fails → retry once with stricter prompt
- `refineScript(scriptData, instruction)` function

**Create `backend/src/routes/script.js`:**
- POST /api/script/generate → { topic, style, duration }
- POST /api/script/refine → { script, instruction }

**Done when:** POST /api/script/generate returns valid script JSON

---

### TASK-004 [x] — Pexels & ElevenLabs Services

**Goal:** Download stock videos and generate AI voiceovers

**Create `backend/src/services/pexelsService.js`:**
```javascript
// searchVideos(keywords, count=5):
//   GET https://api.pexels.com/videos/search
//   Headers: { Authorization: PEXELS_API_KEY }
//   Params: { query: keywords.join(' '), per_page: count, orientation: 'landscape' }
//   Filter: videos where width >= 1920 OR (width >= 1280 && height >= 720)
//   Return: [{ id, pexelsId, url, localPath, width, height, duration, thumbnail, downloaded }]
//
// downloadVideo(videoUrl, filename):
//   Download to storage/videos/{filename}
//   Skip if already exists (cache check)
//   Emit socket progress: { type: 'video_download', percent, filename }
//   Return: localPath
//
// getDownloadedVideos():
//   List all files in storage/videos/
//   Return with metadata
```

**Create `backend/src/services/elevenLabsService.js`:**
```javascript
// generateVoice(text, slideId, options={}):
//   POST https://api.elevenlabs.io/v1/text-to-speech/{voiceId}
//   voiceId default: '21m00Tcm4TlvDq8ikWAM' (Rachel - clear, professional)
//   Headers: { xi-api-key: ELEVENLABS_API_KEY, Content-Type: application/json }
//   Body: { text, model_id: 'eleven_monolingual_v1', voice_settings: { stability: 0.5, similarity_boost: 0.75 } }
//   Response: audio/mpeg stream → save to storage/audio/slide-{slideId}.mp3
//   Get duration using ffprobe after saving
//   Return: { audioPath, audioUrl, duration, characterCount }
//
// getVoiceList():
//   GET https://api.elevenlabs.io/v1/voices
//   Return simplified list: [{ id, name, category }]
```

**Create `backend/src/routes/media.js`:**
- POST /api/media/fetch-videos → { keywords, count }
- POST /api/media/generate-voice → { text, slideId, voiceOptions }
- POST /api/media/generate-all-voices → { slides } (batch)
- GET /api/media/voices → list ElevenLabs voices
- GET /api/storage/videos → list downloaded videos
- GET /api/storage/audio → list generated audio

**Done when:** Videos download to storage/videos/, audio saves to storage/audio/

---

### TASK-005 [x] — FFmpeg Video Engine

**Goal:** Assemble all media into final MP4

**Create `backend/src/services/ffmpegService.js`:**

This is the most important service. Full implementation:

```javascript
// SOUND FX GENERATOR
// generateSFX(type, outputPath):
//   Uses ffmpeg lavfi source (no external files needed):
//   - whoosh: sine=frequency=600:duration=0.3, volume=0.4, fade out
//   - pop: sine=frequency=1200:duration=0.1, volume=0.5
//   - ding: sine=frequency=880:duration=0.2, volume=0.35, fade
//   - swipe: two-step: 800Hz then 400Hz, 0.15s each
//   - swoosh: sine=frequency=300:duration=0.4, lowpass filter

// SLIDE RENDERER
// renderSlide(slide, outputPath, progressCb):
//   Uses ffmpeg -filter_complex approach
//   Background: color=c=0x0D0D1A:size=1920x1080:rate=30
//   For each slide type, build correct filter chain:
//   
//   ALL slides get:
//   - Top bar: drawbox=x=0:y=0:w=1920:h=6:color={accentColor}:thickness=fill
//   - Bottom bar: drawbox=x=0:y=1074:w=1920:h=6:color={accentColor}@0.4:thickness=fill
//   - fade=t=in:st=0:d=0.3 and fade=t=out:st={dur-0.3}:d=0.3
//
//   INTRO slide:
//   - Center box: drawbox=x=260:y=200:w=1400:h=440:color=0x131320:thickness=fill
//   - Title: drawtext with y='340-30*max(0\,1-t/0.5)' and alpha='min(1\,t/0.5)'
//   - Subtitle: delayed 0.4s, fontcolor=0x94A3B8
//
//   TOOL slide:
//   - Left card (x=60,y=120,w=500,h=640): drawbox color=0x131320
//   - Left accent top bar: accentColor fill, h=4
//   - Icon box (x=185,y=180,w=180,h=180): accentColor@0.15
//   - Icon letter: large font, accentColor, slide in
//   - Tool name: fontsize=40, white, fade up
//   - Category badge: accentColor@0.25 bg
//   - Right side: big faded number, desc lines slide from right
//
//   OUTRO slide:
//   - Center card
//   - Main question text  
//   - LIKE + SUBSCRIBE boxes (red)
//   - Animated entrance

// AUDIO MIXER
// mixAudioForSlide(voiceoverPath, sfxEvents, outputPath, duration):
//   sfxEvents: [{ type: 'whoosh', atTime: 0.1 }, { type: 'pop', atTime: 1.2 }]
//   Mix voiceover + generated SFX using amix filter
//   Add ambient low hum (sine=frequency=80, volume=0.03)

// VIDEO WITH AUDIO
// addAudioToVideo(videoPath, audioPath, outputPath, duration):
//   Mux video + audio track
//   If no audio: add silent track

// BACKGROUND OVERLAY (optional)
// overlayBackground(basePath, bgVideoPath, outputPath):
//   Overlay bgVideo at 0.25 opacity using overlay filter
//   Scale bgVideo to 1920x1080 first

// CONCAT ALL SEGMENTS  
// concatSegments(segmentPaths, outputPath):
//   Write concat list file
//   ffmpeg -f concat -safe 0 -i list.txt -c:v libx264 -c:a aac -pix_fmt yuv420p -movflags +faststart

// MAIN FUNCTION
// assembleVideo(project, jobId, io):
//   For each slide:
//     1. generateSFX for slide's soundFX config
//     2. renderSlide → temp segment
//     3. mixAudioForSlide if voiceover exists
//     4. addAudioToVideo
//     io.emit('render_progress', { jobId, percent, step: 'slide X/Y', slideId })
//   concatSegments → final output
//   Clean up temp files
//   Return: { outputPath, duration, fileSize }
```

**Create `backend/src/routes/video.js`:**
```javascript
// In-memory job store: const jobs = new Map()
// 
// POST /api/video/assemble:
//   { projectId } → load project → start assembleVideo in background
//   Return immediately: { jobId, status: 'started' }
//
// GET /api/video/progress/:jobId:
//   Return job status from jobs Map
//
// GET /api/video/download/:projectId:
//   Stream file from storage/output/{projectId}.mp4
//   Set headers: Content-Type video/mp4, Content-Disposition attachment
//
// POST /api/video/cancel/:jobId:
//   Kill ffmpeg process, clean temp files
```

**Done when:** POST /api/video/assemble generates a real MP4 file

---

### TASK-006 [x] — React App Shell & Zustand Store

**Goal:** Main React app layout with state management

**Create `frontend/src/store/editorStore.js`:**
```javascript
// Zustand store with these state slices:
//
// project: null | ProjectObject
// selectedSlideId: null | string
// isPlaying: false
// currentTime: 0
// zoomLevel: 30 (pixels per second on timeline)
// renderJob: { jobId, percent, status, error }
// isDirty: false
//
// Actions:
// loadProject(project) → set project, selectedSlideId = first slide
// setProject(updates) → merge updates into project
// addSlide(type) → create new slide with defaults, add to end
// updateSlide(id, updates) → merge updates into slide
// removeSlide(id) → remove from slides array, reorder
// reorderSlides(from, to) → move slide in array
// selectSlide(id) → set selectedSlideId
// setPlaying(bool) → set isPlaying
// setCurrentTime(t) → set currentTime
// setZoom(level) → set zoomLevel
// startRender(jobId) → set renderJob.jobId, status: 'rendering'
// updateRenderProgress({ percent, step }) → update renderJob
// finishRender(outputPath) → status: 'done', outputPath
// failRender(error) → status: 'error', error message
// markDirty() → isDirty = true
// markSaved() → isDirty = false
```

**Create `frontend/src/api/client.js`:**
```javascript
// Axios instance: baseURL http://localhost:3001
// All functions return response.data.data (unwrap success wrapper)
// Error handling: throw with error message
//
// Functions:
// generateScript(topic, style, duration)
// fetchVideos(keywords, count)
// generateVoice(text, slideId, options)
// generateAllVoices(slides)
// assembleVideo(projectId)
// getRenderProgress(jobId)
// downloadVideo(projectId) → returns download URL
// saveProject(project)
// loadProject(id)
// listProjects()
// deleteProject(id)
// getStorageVideos()
// getStorageAudio()
```

**Create `frontend/src/App.jsx`:**
```jsx
// Full screen dark layout using CSS Grid:
// 
// Grid template:
// "toolbar toolbar toolbar"
// "aipanel  canvas   properties"  
// "aipanel  timeline timeline"
//
// Rows: 56px 1fr 200px
// Cols: 320px 1fr 280px
//
// Background: #0D0D1A
// Import and render all 5 panel components
// Add Socket.io connection: listen for render_progress events → update store
// Show toast notifications for errors/success (simple state-based)
```

**Create `frontend/src/index.css`:**
```css
/* Tailwind base + dark theme CSS variables */
:root {
  --bg-primary: #0D0D1A;
  --bg-panel: #111127;
  --bg-card: #151530;
  --border: #1E1E3F;
  --accent: #7C3AED;
  --accent-light: #A855F7;
  --text-primary: #E2E8F0;
  --text-secondary: #94A3B8;
  --text-muted: #475569;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: var(--bg-primary); color: var(--text-primary); font-family: system-ui, sans-serif; overflow: hidden; }
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: var(--bg-panel); }
::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
```

**Done when:** React app loads, shows dark layout with empty panels

---

### TASK-007 [x] — Toolbar Component

**Goal:** Top navigation bar with all controls

**Create `frontend/src/components/Editor/Toolbar.jsx`:**

```jsx
// Layout: flex row, h-14, bg var(--bg-panel), border-bottom var(--border)
//
// LEFT SECTION:
//   - Logo: "🎬" + "VidAI" text (purple, bold, 18px)
//   - Separator
//   - Project title: inline editable input (click to edit)
//   - Unsaved indicator: small dot if isDirty
//
// CENTER SECTION:
//   - Rewind button (SkipBack icon) → setCurrentTime(0)
//   - Play/Pause button (Play/Pause icon, larger) → togglePlaying
//   - Stop button (Square icon) → setPlaying(false), setCurrentTime(0)
//   - Current time display: "0:03 / 0:33" format
//
// RIGHT SECTION:
//   - "New Project" button (ghost style)
//   - "Open" button (ghost style) → show project list modal
//   - "Save" button (outline) → saveProject, show success toast
//   - Separator
//   - "✨ Generate Script" button (purple filled) → open AI panel tab 1
//   - "▶ Render" button (green filled) → open render modal
//
// All icons from lucide-react
// Button hover states: slightly lighter bg
// Disabled states when no project loaded
```

**Done when:** Toolbar renders with all buttons, play/pause updates store

---

### TASK-008 [x] — Video Canvas (Preview)

**Goal:** Real-time slide preview in the center panel

**Create `frontend/src/components/Editor/VideoCanvas.jsx`:**

```jsx
// Shows live preview of currently selected slide
// 
// Container: maintains 16:9 aspect ratio
//   - Use paddingTop: '56.25%' trick for aspect ratio
//   - Position relative, overflow hidden
//   - Background: #000
//
// When no slide selected: show empty state
//   - Center icon + "Select a slide to preview" text
//
// When slide selected: render SlidePreview
//   - Import and use SlidePreview component
//
// Create frontend/src/components/Editor/SlidePreview.jsx:
//   This renders the slide as HTML/CSS matching the FFmpeg output:
//
//   INTRO slide renders:
//   - Dark bg (#0D0D1A)
//   - Top/bottom accent bars (6px, accentColor)
//   - Center card (darker bg)
//   - Large title text with fade animation
//   - Subtitle below
//   - Tag badge
//   All with framer-motion animations on mount
//
//   TOOL slide renders:
//   - Left card with icon circle, tool name, category badge
//   - Right side with number, desc1, desc2
//   - Accent colors applied
//   framer-motion: staggered children animation
//
//   OUTRO slide renders:
//   - Center card
//   - Question text
//   - LIKE (red) + SUBSCRIBE (red) buttons
//
// Scale preview to fit container using CSS transform: scale()
// Calculate scale: containerWidth / 1920
```

**Done when:** Selecting slide shows correct visual preview with animations

---

### TASK-009 [x] — Timeline Component

**Goal:** Drag-drop timeline with slide blocks

**Create `frontend/src/components/Editor/Timeline.jsx`:**

```jsx
// Full implementation:
//
// Structure:
// ┌─ Time Ruler ─────────────────────────────────────┐
// ├─ Video Track  [slide1][slide2][slide3]────────────┤
// ├─ Audio Track  [voice1][voice2]────────────────────┤
// └─ SFX Track    ◆    ◆         ◆────────────────────┘
//                 │← playhead (red line)
//
// State: scrollLeft, zoom (from store)
//
// TIME RULER:
//   - Shows second markers every 1s (or 5s when zoomed out)
//   - Width = totalDuration * zoomLevel px
//   - Tick marks at each second
//
// PLAYHEAD:
//   - Absolute positioned red vertical line
//   - left = currentTime * zoomLevel - scrollLeft
//   - Drag to seek
//
// VIDEO TRACK (using @dnd-kit/sortable):
//   - DndContext + SortableContext
//   - Each slide = SlideBlock component
//   - Width = slide.duration * zoomLevel px
//   - Drag to reorder → store.reorderSlides()
//
// AUDIO TRACK:
//   - Shows audio bars if slide has voiceover
//   - Same width as corresponding slide block
//   - Simulated waveform: random height bars (deterministic based on slideId)
//
// SFX TRACK:
//   - Small diamond markers at animation keypoints
//   - Color = slide's accentColor
//
// CONTROLS BAR (below tracks):
//   - Zoom: "-" "100%" "+" buttons
//   - Add Slide dropdown
//   - Total duration display
```

**Create `frontend/src/components/Editor/SlideBlock.jsx`:**

```jsx
// Individual slide block on timeline:
// - Width: slide.duration * zoom
// - MinWidth: 60px
// - Height: 56px
// - Background: accentColor at 20% opacity
// - Border-left: 3px solid accentColor
// - Shows: slide number + title (truncated) + duration
// - Selected: brighter border + box-shadow
// - Drag handle icon (left side)
// - Click: selectSlide(id)
// - Right-click: context menu { Duplicate, Delete, Set Duration }
// - Resize handle (right edge): drag to change duration
// Uses @dnd-kit/sortable useSortable hook
```

**Done when:** Timeline shows slides, drag-drop reorders them, playhead moves

---

### TASK-010 [x] — Properties Panel

**Goal:** Right sidebar for editing slide properties

**Create `frontend/src/components/Editor/PropertiesPanel.jsx`:**

```jsx
// Right panel, 280px wide, scrollable
// Shows: "No slide selected" when nothing selected
//
// When slide selected, show sections:
//
// SECTION 1: Slide Info
//   - Type badge (colored by type)
//   - Duration: number input (seconds) with +/- buttons
//   - Order: display only
//
// SECTION 2: Content (conditional on slide.type)
//   For 'tool' type:
//     - Tool name: text input
//     - Category: text input  
//     - Icon letter: single char input (max 1)
//     - Accent color: color input + hex display
//     - Desc 1: text input
//     - Desc 2: text input
//   For 'intro' type:
//     - Title: text input
//     - Subtitle: text input
//     - Tag text: text input
//     - Accent color: color input
//   For 'outro' type:
//     - Question: text input
//     - CTA text: text input
//
// SECTION 3: Animations
//   - Animate In: select dropdown
//     Options: Fade Slide Up | Slide From Left | Slide From Right | Zoom In | Fade In
//   - Animate Out: select dropdown  
//     Options: Fade Out | Slide To Left | Zoom Out
//   Each with duration slider (0.2s - 1.0s)
//
// SECTION 4: Sound FX
//   - On Enter: select { None, Whoosh, Swipe, Pop, Ding, Swoosh }
//   - On Title: select { None, Pop, Ding, Click }
//   - Preview button: plays sound using Web Audio API oscillator
//   - Volume: 0-100 slider
//
// SECTION 5: Media
//   - Background video: thumbnail + "Change" button
//   - Voiceover: audio player if exists, "Generate" button
//
// ALL INPUTS → immediately call store.updateSlide(selectedSlideId, {...})
// Sections separated by subtle dividers
// Each section has collapsible header
```

**Done when:** Editing any property immediately updates the slide and canvas preview

---

### TASK-011 [x] — AI Panel (Script Generator + Media)

**Goal:** Left sidebar with AI-powered generation tools

**Create `frontend/src/components/AIPanel/index.jsx`:**

```jsx
// Left panel, 320px wide
// Tab navigation at top:
//   📝 Script | 🎥 Media | 🎙️ Voice
//
// TAB 1: Script Generator
// Create frontend/src/components/AIPanel/ScriptGenerator.jsx:
//
//   Topic input:
//   - Large textarea placeholder: "e.g. Top 5 AI Tools for Developers in 2025"
//   - Style selector: Educational / Listicle / Tutorial / News
//   - Duration slider: 30s → 600s (show as "30 sec" to "10 min")
//   - "✨ Generate Script" button (full width, purple)
//
//   Loading state:
//   - Animated gradient shimmer
//   - Text: "AI is writing your script..." with dots animation
//
//   Script result:
//   - Each slide as card:
//     * Colored left border (accentColor)
//     * Type badge + duration chip (top right)
//     * Title (bold)
//     * Content preview (2-3 lines)
//     * Narration text (collapsed, click ▼ to expand)
//     * Edit button (opens inline edit)
//   - Slides are draggable to reorder
//   - "Add Slide" button at bottom
//
//   Action buttons:
//   - "Load into Editor" (primary) → store.loadProject()
//   - "Fetch Media" (secondary) → calls pexels for each slide keyword
//   - "Generate All Voices" (secondary) → ElevenLabs for each narration
//
// TAB 2: Media
// Create frontend/src/components/AIPanel/MediaFetcher.jsx:
//   - Search input + search button
//   - Grid 2-col of video thumbnails
//   - Each shows: thumbnail, duration, resolution
//   - Click → assign to selected slide
//   - Download progress bar
//   - "My Downloads" section below
//
// TAB 3: Voice
// Create frontend/src/components/AIPanel/VoiceoverPanel.jsx:
//   - Voice selector (dropdown of ElevenLabs voices)
//   - Stability slider (0-100) with label "Stable ← → Variable"
//   - Style slider (0-100)
//   - Per-slide list:
//     * Slide title
//     * Narration text (editable)
//     * Char count
//     * Generate button + audio player if exists
//   - "Generate All" button at top
//   - Free tier remaining chars counter
```

**Done when:** Script generates, loads into timeline, media fetches, voices generate

---

### TASK-012 [x] — Render Modal & Export

**Goal:** Video render UI with real-time progress

**Create `frontend/src/components/RenderModal.jsx`:**

```jsx
// Full-screen overlay modal (backdrop blur)
// Triggered by "Render" button in toolbar
//
// STATE 1: Pre-render Checklist
//   Title: "Ready to Render?"
//
//   Checklist items:
//   ✅/❌ Script has slides (count)
//   ✅/❌ All slides have content
//   ⚠️/✅ Voiceovers generated (X/Y slides)
//   ✅/❌ Storage space available
//
//   Export settings:
//   - Resolution: 1920×1080 | 1280×720 | 854×480  (radio buttons)
//   - FPS: 24 | 30 | 60
//   - Quality: Fast | Balanced | High Quality
//
//   Buttons: "Cancel" | "Start Render →"
//
// STATE 2: Rendering
//   - Large circular progress (0-100%)
//   - Current step text: "Rendering slide 3 of 7..."
//   - Sub-text: "Adding animations..."
//   - Elapsed time counter
//   - "Cancel" button (stops FFmpeg)
//   - Log output (last 3 lines of render log, scrolling)
//
// STATE 3: Complete
//   - Big ✅ checkmark with framer-motion scale animation
//   - "Video Ready!" title
//   - Stats: duration, file size, resolution
//   - "Download MP4" button (calls /api/video/download/:projectId)
//   - "Render Again" button
//   - "Close" button
//
// STATE 4: Error
//   - ❌ icon
//   - Error message
//   - "Try Again" button
//   - Error details (expandable)
//
// Socket.io: listen for render_progress events
//   Update progress bar + step text in real-time
```

**Create `frontend/src/hooks/useRenderPipeline.js`:**
```javascript
// Custom hook:
// const { startRender, cancelRender, progress, isRendering, isDone, error } = useRenderPipeline()
//
// startRender(project):
//   1. POST /api/video/assemble with projectId
//   2. Get jobId back
//   3. Connect socket, listen for render_progress:{jobId}
//   4. Update store on each event
//   5. On complete: trigger download
//
// cancelRender():
//   POST /api/video/cancel/:jobId
//   Reset state
```

**Done when:** Full render flow works → progress shows → MP4 downloads

---

### TASK-013 [x] — Integration & End-to-End Testing

**Goal:** Connect everything, test full flow

**Tasks:**
1. Test complete flow:
   - Enter topic → Generate Script → slides appear in AI panel
   - Click "Load into Editor" → slides appear in timeline
   - Click "Fetch Media" → videos download (check storage/videos/)
   - Click "Generate All Voices" → MP3s appear (check storage/audio/)
   - Select slide → Properties panel shows correct data
   - Edit property → Canvas preview updates
   - Drag slide in timeline → reorders correctly
   - Click Render → progress shows → MP4 saves to storage/output/
   - Download button works

2. Fix any broken connections between components

3. Add toast notifications:
   - Create `frontend/src/components/common/Toast.jsx`
   - Simple slide-in from bottom-right
   - Types: success (green), error (red), info (blue)
   - Auto-dismiss after 3 seconds

4. Add loading states everywhere:
   - Spinner during API calls
   - Skeleton on timeline while loading project
   - Disabled buttons during rendering

5. Keyboard shortcuts (add to App.jsx useEffect):
   - Space → play/pause
   - Ctrl+S → save project
   - Delete → remove selected slide
   - Ctrl+D → duplicate selected slide
   - Escape → deselect slide / close modal

6. Fix all console errors and warnings

**Done when:** Complete flow works without errors from topic → MP4 download

---

### TASK-014 [x] — Project Manager Page

**Goal:** Home page to manage projects

**Create `frontend/src/pages/ProjectsPage.jsx`:**

```jsx
// Clean project management page
// Shows when no project is open
//
// Header:
//   - "🎬 VidAI" logo
//   - "New Project" button (primary)
//
// Projects grid (2-3 columns):
//   Each project card:
//   - Thumbnail (first slide preview as colored card)
//   - Project title
//   - Slide count + total duration
//   - Created date
//   - "Open" button
//   - "Delete" button (with confirmation)
//   - Hover: slight lift + shadow effect
//
// Empty state:
//   - Big camera icon
//   - "No videos yet"
//   - "Create your first AI video" button
//
// "New Project" flow:
//   - Quick modal: just a title input
//   - Creates empty project → opens editor
//
// Add React Router:
//   - / → ProjectsPage
//   - /editor → EditorPage (current App.jsx content)
//   - /editor/:projectId → load specific project
```

**Done when:** Can navigate between projects page and editor

---

### TASK-015 [x] — Final Polish & README

**Goal:** Production-ready code and documentation

**Tasks:**

1. Performance:
   - Add React.memo to SlideBlock, SlidePreview
   - Debounce property panel inputs (300ms)
   - Use useCallback for event handlers in Timeline

2. Error boundaries:
   - Wrap Editor in ErrorBoundary component
   - Wrap Canvas in ErrorBoundary
   - Show friendly error UI

3. Create `README.md` in project root:
   ```markdown
   # AI Video Editor
   
   ## Quick Start
   1. Clone repo
   2. Add API keys to backend/.env
   3. cd backend && npm install && npm run dev
   4. cd frontend && npm install && npm run dev
   5. Open http://localhost:5173
   
   ## Required API Keys
   - OpenAI: platform.openai.com
   - Pexels: pexels.com/api (FREE)
   - ElevenLabs: elevenlabs.io (FREE tier)
   
   ## Storage
   All files saved locally to backend/storage/
   No cloud required.
   
   ## Phase 1 Features
   [list of features]
   ```

4. Create `PROGRESS_LOG.md` template:
   ```markdown
   # Build Progress Log
   | Task | Status | Date | Notes |
   |------|--------|------|-------|
   ```

5. Add `.gitignore`:
   ```
   node_modules/
   backend/.env
   backend/storage/
   dist/
   .DS_Store
   ```

**Done when:** Project is fully documented and production-ready

---

## ✅ COMPLETION CHECK

Run this mental checklist when all tasks are [x]:
- [ ] npm run dev works in both backend and frontend
- [ ] No TypeErrors in console
- [ ] Script generation returns valid JSON
- [ ] Videos download from Pexels
- [ ] Voiceover generates MP3
- [ ] Timeline shows slides correctly
- [ ] Drag-drop reordering works
- [ ] Properties panel updates preview
- [ ] Render creates valid MP4
- [ ] Download works in browser
- [ ] Project saves/loads from local files

**Phase 1 Complete! 🎉**
Next: See PHASE2_TASKS.md for YouTube upload, auto-thumbnail, and SaaS features.
