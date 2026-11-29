// The static host serves the English home at /. Honor a manual choice first.
if (location.pathname === '/') {
  const supported = document.currentScript.dataset.locales.split(',');
  let choice;
  try {
    choice = localStorage.getItem('ark-nova-language');
    if (!navigator.onLine)
      choice = localStorage.getItem('ark-nova-installed-language') || choice;
  } catch {
    // Storage may be unavailable in a private window.
  }
  for (const tag of [
    choice,
    ...(navigator.languages || [navigator.language]),
  ]) {
    if (!tag) continue;
    const exact = supported.find(
      (locale) => locale.toLowerCase() === tag.toLowerCase(),
    );
    const language = tag.split('-')[0].toLowerCase();
    const locale =
      exact || supported.find((locale) => locale.split('-')[0] === language);
    if (!locale) continue;
    if (locale !== document.currentScript.dataset.defaultLocale) {
      location.replace('/' + locale + location.search + location.hash);
    }
    break;
  }
}
