import { useCallback, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import * as api from '../api/client';
import { baseURL } from '../api/client';
import { useEditorStore } from '../store/editorStore';

/**
 * Drive /api/video/assemble + Socket progress + cancel.
 * @returns {{ startRender: (project: object, exportOptions?: { fps?: number, quality?: string }) => Promise<void>, cancelRender: () => Promise<void>, progress: object, isRendering: boolean, isDone: boolean, error: string|null }}
 */
export function useRenderPipeline() {
  const pollRef = useRef(null);
  const jobIdRef = useRef(null);
  const socketRef = useRef(null);
  const resolveRef = useRef(null);
  const rejectRef = useRef(null);

  const renderJob = useEditorStore((s) => s.renderJob);
  const startRenderStore = useEditorStore((s) => s.startRender);
  const updateRenderProgress = useEditorStore((s) => s.updateRenderProgress);
  const finishRender = useEditorStore((s) => s.finishRender);
  const failRender = useEditorStore((s) => s.failRender);

  useEffect(() => {
    const s = io(baseURL, { transports: ['websocket', 'polling'] });
    socketRef.current = s;
    s.on('render_progress', (payload) => {
      if (!payload?.jobId || payload.jobId !== jobIdRef.current) return;
      updateRenderProgress({ percent: payload.percent, step: payload.step });
    });
    return () => {
      s.disconnect();
      socketRef.current = null;
    };
  }, [updateRenderProgress]);

  const clearPoll = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const cancelRender = useCallback(async () => {
    const id = jobIdRef.current;
    clearPoll();
    if (id) {
      try {
        await api.cancelRender(id);
      } catch {
        /* ignore */
      }
    }
    jobIdRef.current = null;
    failRender('Cancelled');
    rejectRef.current?.(new Error('Cancelled'));
    resolveRef.current = null;
    rejectRef.current = null;
  }, [failRender]);

  const startRender = useCallback(
    async (project, exportOptions) => {
      if (!project?.id) throw new Error('Project missing id');
      clearPoll();
      useEditorStore.getState().resetRenderJob();
      const data = await api.assembleVideo(project.id, project, exportOptions);
      const jobId = data.jobId;
      jobIdRef.current = jobId;
      startRenderStore(jobId);

      return new Promise((resolve, reject) => {
        resolveRef.current = resolve;
        rejectRef.current = reject;
        pollRef.current = setInterval(async () => {
          try {
            const st = await api.getRenderProgress(jobId);
            updateRenderProgress({ percent: st.percent, step: st.step });
            if (st.status === 'done') {
              clearPoll();
              finishRender(st.outputPath);
              jobIdRef.current = null;
              resolveRef.current = null;
              rejectRef.current = null;
              resolve();
            } else if (st.status === 'error' || st.status === 'cancelled') {
              clearPoll();
              failRender(st.error || st.status);
              jobIdRef.current = null;
              const rej = rejectRef.current;
              resolveRef.current = null;
              rejectRef.current = null;
              rej(new Error(st.error || st.status));
            }
          } catch (e) {
            clearPoll();
            failRender(e.message);
            jobIdRef.current = null;
            const rej = rejectRef.current;
            resolveRef.current = null;
            rejectRef.current = null;
            rej(e);
          }
        }, 500);
      });
    },
    [startRenderStore, updateRenderProgress, finishRender, failRender]
  );

  return {
    startRender,
    cancelRender,
    progress: renderJob,
    isRendering: renderJob.status === 'rendering',
    isDone: renderJob.status === 'done',
    error: renderJob.error,
  };
}
