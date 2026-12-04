import Document, {
  DocumentContext,
  DocumentInitialProps,
  Head,
  Html,
  Main,
  NextScript,
} from 'next/document';

interface CustomDocumentProps extends DocumentInitialProps {
  locale: string;
}

/**
 * Clerk publishable keys encode the Frontend API host as base64
 * (`pk_live_<base64(host$)>`). Decoding it here lets us preconnect to the
 * right origin for whichever instance (dev/prod) the build is using.
 */
function getClerkFrontendApi(): string | null {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const encoded = key?.split('_')[2];
  if (!encoded) return null;
  try {
    const host = Buffer.from(encoded, 'base64')
      .toString('utf8')
      .replace(/\$$/, '');
    return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null;
  } catch {
    return null;
  }
}

const CLERK_FRONTEND_API = getClerkFrontendApi();

export default class CustomDocument extends Document<CustomDocumentProps> {
  static async getInitialProps(
    ctx: DocumentContext,
  ): Promise<CustomDocumentProps> {
    const initialProps = await Document.getInitialProps(ctx);

    return {
      ...initialProps,
      locale: ctx.locale ?? ctx.defaultLocale ?? 'en',
    };
  }

  render() {
    return (
      <Html lang={this.props.locale}>
        <Head>
          <meta
            name='theme-color'
            media='(prefers-color-scheme: light)'
            content='#f6f7f2'
          />
          <meta
            name='theme-color'
            media='(prefers-color-scheme: dark)'
            content='#0d1310'
          />
          {/* Warm up the auth origin; clerk-js is fetched right after hydration. */}
          {CLERK_FRONTEND_API && (
            <link rel='preconnect' href={CLERK_FRONTEND_API} crossOrigin='' />
          )}
        </Head>
        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    );
  }
}
