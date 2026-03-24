import { useEffect, useState } from 'react';
import * as api from '../../api/client';
import { useEditorStore } from '../../store/editorStore';
import { Film } from 'lucide-react';
import { publicStorageSrc } from '../../utils/mediaUrl';

/**
 * Poster-style frame from a local/storage video URL.
 * @param {{ src: string }} props
 */
function DownloadVideoThumb({ src }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="w-full h-20 flex flex-col items-center justify-center gap-0.5 bg-black/50 text-[var(--text-muted)]">
        <Film className="w-6 h-6 opacity-60" aria-hidden />
        <span className="text-[9px]">Preview</span>
      </div>
    );
  }
  return (
    <video
      className="w-full h-20 object-cover bg-black pointer-events-none"
      src={src}
      muted
      playsInline
      preload="metadata"
      onLoadedMetadata={(e) => {
        try {
          const v = e.target;
          const d = v.duration;
          if (d && !Number.isNaN(d)) {
            v.currentTime = Math.min(0.25, Math.max(0.05, d * 0.02));
          }
        } catch {
          /* ignore seek errors */
        }
      }}
      onError={() => setFailed(true)}
    />
  );
}

/**
 * Search Pexels, assign clip to selected slide (download on assign).
 * @param {{ onToast?: (t: { type: string, message: string }) => void }} props
 */
export default function MediaFetcher({ onToast }) {
  const [q, setQ] = useState('technology');
  const [orientation, setOrientation] = useState('landscape');
  const [loading, setLoading] = useState(false);
  const [assigningId, setAssigningId] = useState(null);
  const [results, setResults] = useState([]);
  const [searchPage, setSearchPage] = useState(1);
  const [downloads, setDownloads] = useState([]);
  const selectedSlideId = useEditorStore((s) => s.selectedSlideId);
  const updateSlide = useEditorStore((s) => s.updateSlide);

  const refreshDownloads = async () => {
    try {
      const list = await api.getStorageVideos();
      setDownloads(list || []);
    } catch {
      setDownloads([]);
    }
  };

  useEffect(() => {
    refreshDownloads();
  }, []);

  const runSearch = async (page) => {
    setLoading(true);
    try {
      const data = await api.searchVideos([q], 12, page, orientation);
      setResults(data || []);
      setSearchPage(page);
      await refreshDownloads();
      onToast?.({ type: 'success', message: page > 1 ? `Page ${page} loaded` : 'Search complete' });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    } finally {
      setLoading(false);
    }
  };

  const search = () => runSearch(1);

  const loadNextPage = () => runSearch(searchPage + 1);

  const assign = async (item) => {
    if (item?.error) {
      onToast?.({ type: 'error', message: item.error || 'This clip failed to load' });
      return;
    }
    if (!selectedSlideId) {
      onToast?.({ type: 'info', message: 'Select a slide first' });
      return;
    }
    const pickId = item.pexelsId ?? item.id;
    setAssigningId(String(pickId));
    try {
      let localPath = item.localPath || item.path;
      let url =
        item.url ||
        (item.filename ? `/storage/videos/${encodeURIComponent(item.filename)}` : '');
      if (!localPath && item.url && pickId != null) {
        const d = await api.downloadPexelsVideo(item.url, pickId);
        localPath = d.localPath;
        url = d.url || url;
      }
      const fileName = item.filename || (localPath ? localPath.split(/[/\\]/).pop() : '');
      if (!url && fileName) url = `/storage/videos/${encodeURIComponent(fileName)}`;
      if (!url && !localPath) {
        onToast?.({ type: 'error', message: 'No video URL for this item' });
        return;
      }
      updateSlide(selectedSlideId, {
        backgroundVideoPath: localPath || undefined,
        backgroundVideoUrl: url,
      });
      await refreshDownloads();
      onToast?.({ type: 'success', message: 'Assigned to slide' });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <div className="p-2 flex flex-col gap-2 h-full overflow-auto">
      <div className="flex gap-2">
        <input
          className="flex-1 input-dark text-sm py-1 px-2"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          type="button"
          disabled={loading}
          className="px-3 py-1 rounded text-sm font-medium text-white disabled:opacity-50"
          style={{ background: 'var(--accent)' }}
          onClick={search}
        >
          {loading ? '…' : 'Search'}
        </button>
      </div>
      <div className="flex items-center gap-2">
        <label className="text-[10px] shrink-0" style={{ color: 'var(--text-muted)' }}>
          Orientation
        </label>
        <select
          className="flex-1 input-dark text-xs py-1"
          value={orientation}
          onChange={(e) => setOrientation(e.target.value)}
        >
          <option value="landscape">Landscape</option>
          <option value="any">Any</option>
          <option value="portrait">Portrait</option>
          <option value="square">Square</option>
        </select>
      </div>
      {results.length > 0 && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            Page {searchPage} · tap to download & assign
          </span>
          <button
            type="button"
            disabled={loading}
            className="text-[10px] px-2 py-1 rounded border hover:bg-white/5 disabled:opacity-50"
            style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
            onClick={loadNextPage}
          >
            More →
          </button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {results.map((v) => {
          const failed = !!v.error;
          const busy = assigningId === String(v.pexelsId ?? v.id);
          return (
            <button
              key={`pexels-${v.pexelsId ?? v.id}`}
              type="button"
              disabled={failed || busy}
              className="rounded border overflow-hidden text-left transition-colors hover:border-violet-500 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ borderColor: 'var(--border)' }}
              onClick={() => assign(v)}
            >
              {v.thumbnail ? (
                <img src={v.thumbnail} alt="" className="w-full h-20 object-cover" />
              ) : (
                <div className="h-20 bg-black/40" />
              )}
              <div className="p-1 text-[10px]" style={{ color: failed ? '#f87171' : 'var(--text-secondary)' }}>
                {failed ? v.error : `${v.width}×${v.height} · ${v.duration}s`}
                {busy ? ' · Saving…' : ''}
              </div>
            </button>
          );
        })}
      </div>
      <div className="text-xs font-semibold mt-2" style={{ color: 'var(--text-secondary)' }}>
        My Downloads
      </div>
      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
        Click a clip to set it as background on the selected slide.
      </p>
      {downloads.length === 0 ? (
        <p className="text-xs py-2" style={{ color: 'var(--text-muted)' }}>
          No videos in storage yet — search and pick a clip above.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2 max-h-[min(360px,45vh)] overflow-y-auto pb-1">
          {downloads.map((d) => {
            const src = !d.url
              ? ''
              : d.url.startsWith('http')
                ? d.url
                : publicStorageSrc(d.url);
            return (
              <button
                key={d.filename}
                type="button"
                className="rounded border overflow-hidden text-left transition-colors hover:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}
                onClick={() => assign(d)}
                title={d.filename}
              >
                {src ? <DownloadVideoThumb src={src} /> : <div className="h-20 bg-black/40" />}
                <div className="p-1 text-[10px] truncate" style={{ color: 'var(--text-secondary)' }}>
                  {d.filename}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
