import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App.jsx';
import LegalPage from './features/legal/LegalPage.jsx';
import { ResetPasswordPage, takeResetToken } from './features/auth/PasswordReset.jsx';
import SkillCardPage from './features/skillcard/SkillCardPage.jsx';
import { cardIdFromPath } from './features/skillcard/skillText.js';
import './app/index.css';
import { countPageView } from './lib/pageView.js';
import { SERVER_URL } from './lib/config.js';
import { registerServiceWorker } from './lib/install.js';
import { captureJoinCode } from './lib/partyLink.js';
import { captureRoomCode } from './lib/roomLink.js';

countPageView(SERVER_URL);
registerServiceWorker({ prod: import.meta.env.PROD });
captureJoinCode(); // ?join=<code>: a party invite link, used once the game connects
captureRoomCode(); // ?room=<code>: a Custom Room link, the same way

// /privacy, /terms, /reset (the link in a reset email) and /card/<id> (a public skill card) are plain pages; everything else is the game.
const path = window.location.pathname.replace(/\/+$/, '');
const LEGAL = { '/privacy': 'privacy', '/terms': 'terms' }[path] ?? null;
const resetToken = path === '/reset' ? takeResetToken() : null;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {path === '/reset' ? <ResetPasswordPage token={resetToken} /> : LEGAL ? <LegalPage kind={LEGAL} /> : path.startsWith('/card/') ? <SkillCardPage id={cardIdFromPath(path)} /> : <App />}
  </StrictMode>,
);
