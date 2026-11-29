import { useRouter } from 'next/router';
import { useTranslation } from 'next-i18next';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

type DownloadState = 'idle' | 'loading' | 'ready' | 'error' | 'unsupported';

export default function OfflineDownload() {
  const { t } = useTranslation('common');
  const { locale = 'en' } = useRouter();
  const [state, setState] = useState<DownloadState>('idle');
  const [percent, setPercent] = useState(0);
  const channel = useRef<MessagePort | null>(null);
  const currentLocale = useRef(locale);

  useEffect(() => {
    currentLocale.current = locale;
    let active = true;
    setState('idle');
    setPercent(0);
    if (!('serviceWorker' in navigator) || !window.isSecureContext) {
      setState('unsupported');
      return;
    }
    navigator.serviceWorker
      .getRegistration('/')
      .then((registration) => {
        if (!active || !registration?.active) return;
        const { port1, port2 } = new MessageChannel();
        channel.current = port1;
        port1.onmessage = (event) => {
          if (active && event.data.state === 'ready') setState('ready');
          port1.close();
        };
        registration.active.postMessage({ type: 'status', locale }, [port2]);
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
      currentLocale.current = '';
      channel.current?.close();
    };
  }, [locale]);

  async function download() {
    setState('loading');
    setPercent(0);
    try {
      await navigator.serviceWorker.register('/offline-worker.js');
      const registration = await navigator.serviceWorker.ready;
      if (currentLocale.current !== locale) return;
      if (!registration.active) throw new Error('Worker unavailable');
      const { port1, port2 } = new MessageChannel();
      channel.current?.close();
      channel.current = port1;
      port1.onmessage = (event) => {
        if (currentLocale.current !== locale) return;
        const message = event.data;
        setState(message.state);
        if (message.state === 'loading') setPercent(message.percent);
        else {
          port1.close();
          if (message.state === 'ready') {
            try {
              localStorage.setItem('ark-nova-installed-language', locale);
            } catch {
              // The downloaded routes remain available via their direct URLs.
            }
          }
        }
      };
      registration.active.postMessage({ type: 'download', locale }, [port2]);
    } catch {
      if (currentLocale.current === locale) setState('error');
    }
  }

  if (state === 'ready' || state === 'unsupported') {
    return (
      <span role='status' className='text-sm text-muted-foreground'>
        {t('offlinePack.' + state)}
      </span>
    );
  }

  return (
    <Button
      type='button'
      variant='outline'
      size='sm'
      onClick={download}
      disabled={state === 'loading'}
    >
      {state === 'loading'
        ? t('offlinePack.downloading', { percent })
        : t(state === 'error' ? 'offlinePack.retry' : 'offlinePack.download')}
    </Button>
  );
}
