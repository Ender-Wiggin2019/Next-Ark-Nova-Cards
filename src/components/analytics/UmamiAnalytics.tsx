import { useRouter } from 'next/router';
import { useEffect } from 'react';

type Pageview = { url: string; title: string; referrer: string };

declare global {
  interface Window {
    umami?: {
      track: (pageview: (defaults: Pageview) => Pageview) => void;
    };
  }
}

let trackerLoad: Promise<void> | undefined;

function loadTracker() {
  if (!trackerLoad) {
    trackerLoad = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://umami.ender-wiggin.com/script.js';
      script.dataset.websiteId = 'f2a10fa7-5a6f-4329-9bdf-c239f51b6c52';
      script.dataset.autoTrack = 'false';
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        trackerLoad = undefined;
        reject();
      };
      document.head.append(script);
    });
  }
  return trackerLoad;
}

export function UmamiAnalytics() {
  const { events } = useRouter();

  useEffect(() => {
    let lastUrl: string | undefined;
    let referrer = document.referrer.startsWith(location.origin + '/')
      ? ''
      : document.referrer;
    let connection = 0;

    // Discard visits still waiting for the script if connectivity is lost.
    function discardPending() {
      connection++;
      referrer = '';
    }

    async function visit() {
      const url = location.pathname + location.search + location.hash;
      if (url === lastUrl) return;
      lastUrl = url;
      if (!navigator.onLine) {
        discardPending();
        return;
      }

      const pageview = { url, title: document.title, referrer };
      referrer = url;
      const atVisit = connection;
      try {
        await loadTracker();
      } catch {
        return;
      }
      if (navigator.onLine && connection === atVisit) {
        window.umami?.track((defaults) => ({ ...defaults, ...pageview }));
      }
    }

    void visit();
    events.on('routeChangeComplete', visit);
    events.on('hashChangeComplete', visit);
    window.addEventListener('offline', discardPending);
    return () => {
      discardPending();
      window.removeEventListener('offline', discardPending);
      events.off('routeChangeComplete', visit);
      events.off('hashChangeComplete', visit);
    };
  }, [events]);

  return null;
}
