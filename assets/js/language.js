(() => {
  'use strict';
  const key = 'tunacan.language.v1';
  const buttons = document.querySelectorAll('.language-switch button');
  const copy = window.TURKISH_COPY;
  const originals = new WeakMap();
  const attributes = ['title', 'aria-label', 'placeholder', 'alt'];
  const isTurkish = () => document.documentElement.lang === 'tr';

  function translate(text) {
    if (Object.hasOwn(copy, text)) return copy[text];
    let match = text.match(/^([\d,]+) (countries|country|cities|city|passes|pass)$/);
    if (match) {
      const unit = match[2].startsWith('co') ? 'ülke' : match[2].startsWith('ci') ? 'şehir' : 'geçit';
      return match[1].replaceAll(',', '.') + ' ' + unit;
    }
    match = text.match(/^✓ Visited · (\d+) \/ 81 cities$/);
    if (match) return '✓ Gittim · ' + match[1] + ' / 81 şehir';
    match = text.match(/^This update removes (\d+) saved entries from the public map\./);
    if (match) return 'Bu güncelleme herkese açık haritadan ' + match[1] + ' kaydı silecek. Değişiklikler yayımlansın mı?';
    match = text.match(/^GitHub did not confirm the request \((\d+)\)/);
    if (match) return 'GitHub isteği onaylamadı (' + match[1] + '). Değişikliklerin hâlâ bu tarayıcıda.';
    return text.replace(/Approximate road location|Named pass on OpenStreetMap|Custom location|Needs review/g, s => copy[s])
      .replace(/(\d),(\d{3} m\b)/g, '$1.$2');
  }

  function t(source) {
    if (!isTurkish() || !source.trim()) return source;
    const english = source.trim().replace(/\s+/g, ' ');
    const translated = translate(english);
    return translated === english ? source : source.replace(source.trim(), () => translated);
  }
  window.SiteLanguage = { t };

  // Keep the original DOM nodes, event handlers and form state across switches.
  function update(node) {
    if (!node) return;
    const value = node.nodeValue;
    const previous = originals.get(node);
    const source = previous && previous.translated === value ? previous.source : value;
    const translated = t(source);
    if (translated !== source) originals.set(node, { source, translated });
    else originals.delete(node);
    if (value !== translated) node.nodeValue = translated;
  }

  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.parentElement?.closest('script,style,noscript,textarea,[translate="no"]')) update(node);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      for (const attr of attributes) update(node.getAttributeNode(attr));
      if (node.matches('meta[name="description"]')) update(node.getAttributeNode('content'));
      if (node.matches('input[type="submit"]')) update(node.getAttributeNode('value'));
    }
  }
  function localize(root) {
    visit(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) visit(walker.currentNode);
  }

  // Leaflet and the form generate new English UI while the page is open.
  const observer = new MutationObserver(records => {
    for (const change of records) {
      if (!change.target.isConnected) continue;
      if (change.type === 'childList') {
        for (const node of change.addedNodes) if (node.isConnected) localize(node);
      } else visit(change.target);
    }
  });
  function apply(lang) {
    observer.disconnect();
    document.documentElement.lang = lang;
    for (const btn of buttons) btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    document.dispatchEvent(new Event('site-language'));
    localize(document.documentElement);
    if (isTurkish()) {
      for (const root of document.querySelectorAll('.page-geojourney main, #gj-message, #msgForm, #msgToast')) {
        observer.observe(root, { subtree: true, childList: true, characterData: true,
          attributes: true, attributeFilter: [...attributes, 'value'] });
      }
    }
  }
  function preference() {
    try { return localStorage.getItem(key) === 'tr' ? 'tr' : 'en'; }
    catch { return 'en'; }
  }
  for (const btn of buttons) btn.addEventListener('click', () => {
    const lang = btn.dataset.lang;
    try { localStorage.setItem(key, lang); } catch { /* Private browsing may block storage. */ }
    if (document.documentElement.lang !== lang) apply(lang);
  });
  if (preference() === 'tr') apply('tr');
  window.addEventListener('pageshow', event => {
    if (event.persisted && preference() !== document.documentElement.lang) apply(preference());
  });
})();
