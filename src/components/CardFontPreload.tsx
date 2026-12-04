import Head from 'next/head';

/**
 * Game cards (styled by arknova.css) use these faces. Without a hint the
 * browser only discovers them after JS has rendered the first card, so card
 * text flashes in a fallback font. Preloading starts the download in parallel
 * with the JS bundle. Only include on pages that show cards above the fold.
 */
const CARD_FONTS = [
  '/img/fonts/MyriadPro-Bold.woff',
  '/img/fonts/MyriadPro-Regular.woff',
  '/img/fonts/MyriadPro-Cond.woff',
];

export function CardFontPreload() {
  return (
    <Head>
      {CARD_FONTS.map((href) => (
        <link
          key={href}
          rel='preload'
          href={href}
          as='font'
          type='font/woff'
          crossOrigin='anonymous'
        />
      ))}
    </Head>
  );
}
