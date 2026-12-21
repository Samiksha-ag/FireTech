import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App.jsx';
import LegalPage from './features/legal/LegalPage.jsx';
import { ResetPasswordPage, takeResetToken } from './features/auth/PasswordReset.jsx';
import './app/index.css';
import { countPageView } from './lib/pageView.js';
import { SERVER_URL } from './lib/config.js';

countPageView(SERVER_URL);

// /privacy, /terms and /reset (the link in a reset email) are plain pages; everything else is the game.
const path = window.location.pathname.replace(/\/+$/, '');
const LEGAL = { '/privacy': 'privacy', '/terms': 'terms' }[path] ?? null;
const resetToken = path === '/reset' ? takeResetToken() : null;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {path === '/reset' ? <ResetPasswordPage token={resetToken} /> : LEGAL ? <LegalPage kind={LEGAL} /> : <App />}
  </StrictMode>,
);
