import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ConnectorsPage from './pages/ConnectorsPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';

function Protected({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <p className="boot">Loading…</p>;
  return user ? children : <Navigate to="/login" replace state={{ from: location }} />;
}

function GuestOnly({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <p className="boot">Loading…</p>;
  const from = location.state?.from;
  const destination = from?.pathname?.startsWith('/') && !from.pathname.startsWith('//')
    ? `${from.pathname}${from.search || ''}${from.hash || ''}`
    : '/';
  return user ? <Navigate to={destination} replace /> : children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route path="/connectors" element={<Protected><ConnectorsPage /></Protected>} />
      <Route path="/login" element={<GuestOnly><AuthPage /></GuestOnly>} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
