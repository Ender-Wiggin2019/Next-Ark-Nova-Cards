// Run after packaging the static site so the list includes lazy chunks, data and media.
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import config from '../next-i18next.config.js';

const { i18n } = config;

const out = path.resolve('out');
const groups = {
  shared: [],
  ...Object.fromEntries(i18n.locales.map((locale) => [locale, []])),
};
// Next emits identical translation props for many card detail routes. Keep one
// cache entry per language and content type so these files download only once.
const aliases = new Map();
const canonicalUrls = new Map();
const digest = createHash('sha256');
const workerSource = await readFile(
  new URL('./offline-worker.js', import.meta.url),
  'utf8',
);
digest.update(workerSource);
async function collect(directory) {
  for (const name of (await readdir(directory, { withFileTypes: true })).sort(
    (a, b) => a.name.localeCompare(b.name, 'en'),
  )) {
    const file = path.join(directory, name.name);
    if (name.isDirectory()) {
      if (directory === out && name.name === '_archive') continue;
      await collect(file);
      continue;
    }
    const relative = path.relative(out, file).split(path.sep).join('/');
    if (
      relative.startsWith('_archive/') ||
      /^(offline-(?:manifest.*\.json|worker\.js)|_headers|_redirects|robots\.txt|sitemap.*\.xml)$/.test(
        relative,
      ) ||
      /(?:\.map|\.DS_Store|\.ts)$/.test(relative)
    )
      continue;
    const bytes = await readFile(file);
    // Explicit HTML URLs may redirect on a static host. Download via the public route.
    let url = '/' + relative.split('/').map(encodeURIComponent).join('/');
    let group = 'shared';
    if (url.endsWith('.html')) {
      url =
        url
          .replace(/\/index\.html$/, '/')
          .replace(/\.html$/, '')
          .replace(/\/$/, '') || '/';
      // A web server may deliberately give its error page status 404.
      if (/(^|\/)404$|(^|\/)500$/.test(url)) continue;
      const first = url.split('/')[1];
      group =
        url === '/'
          ? 'shared'
          : i18n.locales.includes(first)
            ? first
            : i18n.defaultLocale;
    } else if (url.startsWith('/_next/data/')) {
      const first = url.split('/')[4]?.replace(/\.json$/, '');
      group = i18n.locales.includes(first) ? first : i18n.defaultLocale;
    }
    const integrity =
      'sha256-' + createHash('sha256').update(bytes).digest('base64');
    const key = [group, path.extname(relative), integrity].join('|');
    const canonical = canonicalUrls.get(key);
    if (canonical) {
      if (canonical !== url) aliases.set(url, canonical);
    } else {
      canonicalUrls.set(key, url);
      groups[group].push([url, integrity, bytes.length]);
    }
    digest.update(JSON.stringify([group, url, integrity]));
  }
}
await collect(out);
const version = digest.digest('hex').slice(0, 20);
await writeFile(
  path.join(out, 'offline-manifest-' + version + '.json'),
  JSON.stringify(groups),
);
await writeFile(
  path.join(out, 'offline-worker.js'),
  workerSource
    .replace('__PACK_VERSION__', version)
    .replace('/* offline aliases */ {}', () =>
      JSON.stringify(Object.fromEntries(aliases)),
    ),
);
console.log('Offline packages generated for ' + i18n.locales.join(', '));
