import { AnimatePresence, motion } from 'framer-motion';

/**
 * Bottom-right toast stack.
 * @param {{ items: { id: string, type: 'success'|'error'|'info', message: string }[], onDismiss: (id: string) => void }} props
 */
export default function Toast({ items, onDismiss }) {
  return (
    <div className="fixed bottom-4 right-4 z-[200] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="pointer-events-auto min-w-[220px] max-w-sm rounded-lg border px-3 py-2 text-sm shadow-lg"
            style={{
              background: 'var(--bg-panel)',
              borderColor: 'var(--border)',
              color: t.type === 'error' ? '#fca5a5' : t.type === 'success' ? '#86efac' : '#93c5fd',
            }}
          >
            <div className="flex justify-between gap-2">
              <span>{t.message}</span>
              <button type="button" className="text-[#64748B] hover:text-white" onClick={() => onDismiss(t.id)} aria-label="Dismiss">
                ×
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
