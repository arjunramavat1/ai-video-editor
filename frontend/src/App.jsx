import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProjectsPage from './pages/ProjectsPage';
import EditorPage from './pages/EditorPage';
import { useState, useCallback } from 'react';
import Toast from './components/common/Toast';

/**
 * App routes: home projects + editor.
 */
export default function App() {
  const [toasts, setToasts] = useState([]);
  const pushToast = useCallback((t) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { ...t, id }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 3000);
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ProjectsPage onToast={pushToast} />} />
        <Route path="/editor" element={<EditorPage />} />
        <Route path="/editor/:projectId" element={<EditorPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toast items={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </BrowserRouter>
  );
}
