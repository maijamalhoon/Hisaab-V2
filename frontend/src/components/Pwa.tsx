import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useFinance } from '../data/context';
import { Dialog, Icon } from './ui';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
const InstallContext = createContext<InstallEvent | null>(null);
export function PwaProvider({ children }: { children: ReactNode }) {
  const { announce } = useFinance(),
    [install, setInstall] = useState<InstallEvent | null>(null);
  const {
    needRefresh: [refresh, setRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError: () =>
      announce('Offline setup couldn’t finish. Reconnect and reload to try again.'),
  });
  useEffect(() => {
    const ready = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    const installed = () => setInstall(null);
    addEventListener('beforeinstallprompt', ready);
    addEventListener('appinstalled', installed);
    return () => {
      removeEventListener('beforeinstallprompt', ready);
      removeEventListener('appinstalled', installed);
    };
  }, []);
  return (
    <InstallContext.Provider value={install}>
      {refresh && (
        <div className="pwa-update" role="status">
          <span>Update ready</span>
          <button
            onClick={() => {
              if (document.querySelector('dialog[open]')) {
                announce('Save or close your draft before updating.');
                return;
              }
              void updateServiceWorker(true);
            }}
          >
            Reload
          </button>
          <button onClick={() => setRefresh(false)} aria-label="Update later">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      {children}
    </InstallContext.Provider>
  );
}
export function InstallButton() {
  const install = useContext(InstallContext),
    [used, setUsed] = useState(false),
    [help, setHelp] = useState(false);
  const standalone = matchMedia('(display-mode: standalone)').matches;
  return !standalone && !used ? (
    <>
      <button
        className="settings-row"
        onClick={async () => {
          if (!install) {
            setHelp(true);
            return;
          }
          await install.prompt();
          const result = await install.userChoice;
          setUsed(result.outcome === 'accepted');
        }}
      >
        <Icon name="download" size={20} />
        <span>Install Hisaab</span>
        <Icon name="chevron" size={17} />
      </button>
      {help && (
        <Dialog title="Install Hisaab" onClose={() => setHelp(false)}>
          <div className="install-guide">
            <Icon name="share" size={36} />
            <Icon name="arrow" size={20} />
            <Icon name="plus" size={36} />
            <p>
              Open your browser’s Share or menu button, then choose <b>Add to Home Screen</b> or{' '}
              <b>Install</b>.
            </p>
            <small>Install from Safari on iPhone or Chrome on Android.</small>
          </div>
        </Dialog>
      )}
    </>
  ) : null;
}
