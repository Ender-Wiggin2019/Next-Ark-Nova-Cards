import { ClerkProvider } from '@clerk/nextjs';
import { AppProps } from 'next/app';
import dynamic from 'next/dynamic';
import Script from 'next/script';
import { appWithTranslation } from 'next-i18next';
import { ThemeProvider } from 'next-themes';

import '@masadora/react/styles.css';
import '@/styles/globals.css';
import '@/styles/arknova.css';
import '@/styles/odometer.css';
import '@/styles/clerk.css';
import { ArkNovaMasadoraProvider } from '@/components/masadora/ArkNovaMasadoraProvider';

// Mount Sonner client-side so toasts hydrate properly without bloating the initial bundle.
const Toaster = dynamic(
  () => import('@/components/ui/sonner').then((mod) => mod.Toaster),
  { ssr: false },
);

function MyApp({ Component, pageProps }: AppProps) {
  return (
    <>
      <Script
        strategy='lazyOnload'
        src='https://umami.ender-wiggin.com/script.js'
        data-website-id='f2a10fa7-5a6f-4329-9bdf-c239f51b6c52'
      />
      <Script
        strategy='lazyOnload'
        src='https://www.googletagmanager.com/gtag/js?id=G-49MVJ63XFT'
      />
      <Script
        id='google-analytics'
        strategy='lazyOnload'
        dangerouslySetInnerHTML={{
          __html: `
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-49MVJ63XFT', {
            page_path: window.location.pathname,
          });
        `,
        }}
      />
      <ThemeProvider
        attribute='class'
        defaultTheme='light'
        enableSystem
        disableTransitionOnChange
      >
        <ClerkProvider {...pageProps}>
          <ArkNovaMasadoraProvider>
            <Component {...pageProps} />
          </ArkNovaMasadoraProvider>
        </ClerkProvider>
        <Toaster />
      </ThemeProvider>
    </>
  );
}

export default appWithTranslation(MyApp);
