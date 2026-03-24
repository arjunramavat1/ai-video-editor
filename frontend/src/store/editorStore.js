import { create } from 'zustand';
import { normalizeSlideForEditor } from '../utils/slideContent';

const defaultRenderJob = () => ({
  jobId: null,
  percent: 0,
  status: 'idle',
  error: null,
  step: '',
  outputPath: null,
});

/**
 * @typedef {object} Slide
 * @typedef {object} Project
 */

export const useEditorStore = create((set, get) => ({
  project: null,
  selectedSlideId: null,
  isPlaying: false,
  currentTime: 0,
  zoomLevel: 30,
  renderJob: defaultRenderJob(),
  isDirty: false,
  aiPanelTab: 0,
  renderModalOpen: false,

  loadProject: (project) => {
    const raw = project?.slides || [];
    const slides = raw.map((s) => normalizeSlideForEditor(s));
    const firstId = slides[0]?.id ?? null;
    set({
      project: { ...project, slides },
      selectedSlideId: firstId,
      isDirty: false,
    });
  },

  setProject: (updates) => {
    const cur = get().project;
    if (!cur) return;
    set({ project: { ...cur, ...updates }, isDirty: true });
  },

  addSlide: (type = 'tool') => {
    const cur = get().project;
    if (!cur) return;
    const slides = [...(cur.slides || [])];
    const id = `slide-${Date.now()}`;
    const order = slides.length;
    slides.push({
      id,
      type,
      order,
      duration: 5,
      content: {
        title: 'New slide',
        subtitle: '',
        toolName: 'Tool',
        category: 'Category',
        desc1: '',
        desc2: '',
        icon: 'N',
        accentColor: '#7C3AED',
        points: [],
      },
      animations: { in: 'fadeIn', out: 'fadeOut' },
      soundFX: { onEnter: 'null', onTitle: 'null' },
      narration: '',
    });
    set({
      project: { ...cur, slides },
      selectedSlideId: id,
      isDirty: true,
    });
  },

  updateSlide: (id, updates) => {
    const cur = get().project;
    if (!cur?.slides) return;
    const slides = cur.slides.map((s) => (s.id === id ? { ...s, ...updates, content: { ...s.content, ...(updates.content || {}) } } : s));
    set({ project: { ...cur, slides }, isDirty: true });
  },

  removeSlide: (id) => {
    const cur = get().project;
    if (!cur?.slides) return;
    const slides = cur.slides.filter((s) => s.id !== id).map((s, i) => ({ ...s, order: i }));
    let selectedSlideId = get().selectedSlideId;
    if (selectedSlideId === id) {
      selectedSlideId = slides[0]?.id ?? null;
    }
    set({ project: { ...cur, slides }, selectedSlideId, isDirty: true });
  },

  reorderSlides: (fromIndex, toIndex) => {
    const cur = get().project;
    if (!cur?.slides) return;
    const slides = [...cur.slides];
    const [moved] = slides.splice(fromIndex, 1);
    slides.splice(toIndex, 0, moved);
    const reordered = slides.map((s, i) => ({ ...s, order: i }));
    set({ project: { ...cur, slides: reordered }, isDirty: true });
  },

  duplicateSlide: (id) => {
    const cur = get().project;
    const slide = cur?.slides?.find((s) => s.id === id);
    if (!slide) return;
    const newId = `slide-${Date.now()}`;
    const copy = {
      ...JSON.parse(JSON.stringify(slide)),
      id: newId,
      order: (cur.slides?.length || 0),
    };
    const slides = [...(cur.slides || []), copy].map((s, i) => ({ ...s, order: i }));
    set({ project: { ...cur, slides }, selectedSlideId: newId, isDirty: true });
  },

  selectSlide: (id) => set({ selectedSlideId: id }),

  setPlaying: (bool) => set({ isPlaying: !!bool }),

  setCurrentTime: (t) => set({ currentTime: Math.max(0, t) }),

  setZoom: (level) => set({ zoomLevel: Math.max(8, Math.min(120, level)) }),

  startRender: (jobId) =>
    set({
      renderJob: {
        jobId,
        percent: 0,
        status: 'rendering',
        error: null,
        step: 'Starting…',
        outputPath: null,
      },
    }),

  updateRenderProgress: ({ percent, step }) =>
    set((state) => ({
      renderJob: {
        ...state.renderJob,
        percent: percent ?? state.renderJob.percent,
        step: step ?? state.renderJob.step,
      },
    })),

  finishRender: (outputPath) =>
    set({
      renderJob: {
        ...get().renderJob,
        status: 'done',
        percent: 100,
        outputPath: outputPath || null,
      },
    }),

  failRender: (error) =>
    set({
      renderJob: {
        ...get().renderJob,
        status: 'error',
        error: error || 'Unknown error',
      },
    }),

  resetRenderJob: () => set({ renderJob: defaultRenderJob() }),

  markDirty: () => set({ isDirty: true }),
  markSaved: () => set({ isDirty: false }),

  setAiPanelTab: (tab) => set({ aiPanelTab: tab }),
  setRenderModalOpen: (open) => set({ renderModalOpen: !!open }),

  newEmptyProject: (title = 'Untitled') => {
    const id = `proj-${Date.now()}`;
    get().loadProject({
      id,
      title,
      createdAt: new Date().toISOString(),
      slides: [],
      keywords: [],
    });
  },
}));
