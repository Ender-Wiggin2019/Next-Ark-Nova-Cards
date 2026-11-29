import Document, {
  DocumentContext,
  DocumentInitialProps,
  Head,
  Html,
  Main,
  NextScript,
} from 'next/document';
import languageConfig from '../../next-i18next.config';

interface CustomDocumentProps extends DocumentInitialProps {
  locale: string;
}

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
          {process.env.NEXT_PUBLIC_STATIC_SITE === '1' && (
            <script
              src='/site-language.js'
              defer
              data-locales={languageConfig.i18n.locales.join(',')}
              data-default-locale={languageConfig.i18n.defaultLocale}
            />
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
