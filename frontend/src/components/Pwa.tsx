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
      announce(
        'Internet ke baghair chalne ki tayyari nahi ho saki. Internet chala kar dobara kholo.',
      ),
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
          <span>Naya version aa gaya</span>
          <button
            onClick={() => {
              if (document.querySelector('dialog[open]')) {
                announce('Pehle jo likh rahe ho woh save ya band karo.');
                return;
              }
              void updateServiceWorker(true);
            }}
          >
            Dobara kholo
          </button>
          <button onClick={() => setRefresh(false)} aria-label="Baad mein">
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
        <span>Hisaab phone par lagao</span>
        <Icon name="chevron" size={17} />
      </button>
      {help && (
        <Dialog title="Hisaab phone par lagao" onClose={() => setHelp(false)}>
          <div className="install-guide">
            <Icon name="share" size={36} />
            <Icon name="arrow" size={20} />
            <Icon name="plus" size={36} />
            <p>
              Browser ka Share ya menu button dabao, phir chuno <b>Add to Home Screen</b> ya{' '}
              <b>Install</b>.
            </p>
            <small>iPhone par Safari se, Android par Chrome se.</small>
          </div>
        </Dialog>
      )}
    </>
  ) : null;
}
