import { useEditorStore } from '../../store/editorStore';
import ScriptGenerator from './ScriptGenerator';
import MediaFetcher from './MediaFetcher';
import VoiceoverPanel from './VoiceoverPanel';

const tabs = [
  { id: 0, label: '📝 Script' },
  { id: 1, label: '🎥 Media' },
  { id: 2, label: '🎙️ Voice' },
];

/**
 * Left AI sidebar with tabs.
 * @param {{ onToast?: (t: { type: string, message: string }) => void }} props
 */
export default function AIPanel({ onToast }) {
  const tab = useEditorStore((s) => s.aiPanelTab);
  const setAiPanelTab = useEditorStore((s) => s.setAiPanelTab);

  return (
    <aside className="h-full flex flex-col shrink-0 border-r" style={{ width: 320, background: 'var(--bg-panel)', borderColor: 'var(--border)' }}>
      <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`flex-1 py-2 text-xs font-medium border-b-2 transition-colors ${tab === t.id ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}
            style={{ borderColor: tab === t.id ? 'var(--accent)' : 'transparent' }}
            onClick={() => setAiPanelTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        {tab === 0 && <ScriptGenerator onToast={onToast} />}
        {tab === 1 && <MediaFetcher onToast={onToast} />}
        {tab === 2 && <VoiceoverPanel onToast={onToast} />}
      </div>
    </aside>
  );
}
