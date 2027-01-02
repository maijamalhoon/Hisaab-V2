import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './design';
import '../../design-system/components.css';
import './styles.css';
import './play.css';
import './look.css';
import { FinanceProvider } from './data/context';
import { App } from './App';
import { PwaProvider } from './components/Pwa';
import { SyncProvider } from './data/SyncProvider';

// Supabase email links return an implicit session fragment. Remove it from the URL
// before routing, keep it only for the callback screen, and verify it with Auth.
if (/^#(?:access_token=|error=)/.test(location.hash)) {
  sessionStorage.setItem('hisaab-auth-callback', location.hash.slice(1));
  history.replaceState(null, '', location.pathname + location.search + '#/auth/callback');
}
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <FinanceProvider>
        <SyncProvider>
          <PwaProvider>
            <App />
          </PwaProvider>
        </SyncProvider>
      </FinanceProvider>
    </HashRouter>
  </React.StrictMode>,
);
