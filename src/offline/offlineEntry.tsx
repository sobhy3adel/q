import { createRoot } from 'react-dom/client';
import App from '../App.tsx';
import '../index.css';
import { installAntiExtractGuards } from '../utils/antiExtract';
import { verifyOfflineRuntimeIntegrity } from '../utils/offlineIntegrity';

installAntiExtractGuards();

const pass = window.__PPT_OFFLINE_PASS__;
try {
  delete window.__PPT_OFFLINE_PASS__;
} catch {
  window.__PPT_OFFLINE_PASS__ = undefined;
}

const verified = verifyOfflineRuntimeIntegrity(pass?.license, pass?.actKey);

createRoot(document.getElementById('root')!).render(
  <App
    isOfflineBundle={true}
    offlineLicense={verified ? pass?.license : undefined}
    offlineTampered={!verified}
  />
);
