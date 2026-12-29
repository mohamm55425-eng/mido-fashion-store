import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectDevice() {
  if (typeof window === 'undefined') return { isIOS: false, isMobile: false };
  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isAndroid = /android/.test(ua);
  const isMobile = isIOS || isAndroid || /mobile/.test(ua) || window.innerWidth <= 768;
  return { isIOS, isMobile };
}

/**
 * Manages PWA installation without storing any permanent dismissal flag in localStorage.
 * The install button & prompt stay available whenever the app is opened outside standalone mode.
 */
export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => checkStandalone());
  const [device, setDevice] = useState(() => detectDevice());

  useEffect(() => {
    const updateDevice = () => {
      setIsStandalone(checkStandalone());
      setDevice(detectDevice());
    };

    updateDevice();

    const mq = window.matchMedia('(display-mode: standalone)');
    const onMqChange = () => setIsStandalone(checkStandalone());
    mq.addEventListener?.('change', onMqChange);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(checkStandalone());
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('resize', updateDevice);

    return () => {
      mq.removeEventListener?.('change', onMqChange);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('resize', updateDevice);
    };
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'manual'> => {
    if (!deferredPrompt) return 'manual';
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
        return 'accepted';
      }
      // Keep UI available even when dismissed; browser may require manual install steps next
      return 'dismissed';
    } catch {
      return 'manual';
    }
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isStandalone,
    isIOS: device.isIOS,
    isMobile: device.isMobile,
    install,
  };
}
