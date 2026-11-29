// Next 13's Pages Router can prerender i18n pages, but its standalone export
// command rejects i18n. Publish the production build's public SSG routes.
import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import languageConfig from '../next-i18next.config.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(root, '.next-static');
const out = path.join(root, 'out');
const pages = path.join(dist, 'server/pages');
const { defaultLocale, locales } = languageConfig.i18n;

function run(script, args = []) {
  execFileSync(process.execPath, [path.join(root, script), ...args], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, NEXT_PUBLIC_STATIC_SITE: '1' },
  });
}

async function publish(source, relative) {
  const destination = path.join(out, relative);
  await mkdir(path.dirname(destination), { recursive: true });
  await cp(source, destination);
}

function htmlFile(route) {
  if (route === '/404' || route === '/500') return route.slice(1) + '.html';
  return path.join(route.slice(1), 'index.html');
}

await rm(dist, { recursive: true, force: true, maxRetries: 4 });
run('node_modules/next/dist/bin/next', ['build']);
const { routes } = JSON.parse(
  await readFile(path.join(dist, 'prerender-manifest.json'), 'utf8'),
);
const buildId = (await readFile(path.join(dist, 'BUILD_ID'), 'utf8')).trim();
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const publicDir = path.join(root, 'public');
await cp(publicDir, out, {
  recursive: true,
  filter: (source) => {
    const relative = path.relative(publicDir, source);
    return (
      !relative.split(path.sep).some((segment) => segment.startsWith('.')) &&
      !/^(?:robots\.txt|sitemap(?:-\d+)?\.xml)$/.test(relative) &&
      !/\.(?:tsx?|jsx|psd|map)$|\.missing\.json$/i.test(relative)
    );
  },
});
await cp(path.join(dist, 'static'), path.join(out, '_next/static'), {
  recursive: true,
});

for (const route of [
  ...Object.keys(routes),
  ...locales.map((locale) => '/' + locale + '/500'),
]) {
  const source = path.join(pages, route.slice(1));
  const urls = [route];
  if (
    route === '/' + defaultLocale ||
    route.startsWith('/' + defaultLocale + '/')
  ) {
    urls.push(route.slice(defaultLocale.length + 1) || '/');
  }
  for (const url of urls) {
    await publish(source + '.html', htmlFile(url));
    if (routes[route]?.dataRoute) {
      const target = url === '/' ? 'index' : url.slice(1);
      await publish(
        source + '.json',
        path.join('_next/data', buildId, target + '.json'),
      );
    }
  }
}
run('scripts/api-archive.mjs');
run('scripts/offline-manifest.mjs');
console.log(
  'Static site ready in out/ (' +
    Object.keys(routes).length +
    ' prerendered routes).',
);
