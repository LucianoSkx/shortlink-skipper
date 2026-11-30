'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./helpers/harness');

test('shortish cache signature never serializes innerHTML', () => {
  const h = load({ href: 'https://spa.example/view', querySelector: () => null });
  let reads = 0;
  Object.defineProperty(h.doc.body, 'innerHTML', {
    configurable: true,
    get() {
      reads += 1;
      return '<p>x</p>';
    },
  });
  h.doc.body.innerText = 'Loading your link';
  h.api.looksLikeShortlink();
  h.api.looksLikeShortlink();
  h.api.looksLikeShortlink();
  assert.strictEqual(reads, 0, 'signature must not read innerHTML');
});

test('shortish cache still invalidates when the body changes', () => {
  const h = load({ href: 'https://spa.example/view', querySelector: () => null });
  h.doc.body.innerText = 'short';
  assert.strictEqual(h.api.looksLikeShortlink(), false);
  h.doc.body.innerText = 'a much longer body with new text';
  assert.strictEqual(h.api.looksLikeShortlink(), false);
  assert.strictEqual(h.api.trace.detected, false);
});

test('enableInteractions registers each capture listener once', () => {
  const h = load({ querySelector: () => null });
  const counts = {};
  h.doc.addEventListener = (type) => {
    counts[type] = (counts[type] || 0) + 1;
  };
  h.api.enableInteractions();
  h.api.enableInteractions();
  h.api.enableInteractions();
  for (const type of ['contextmenu', 'copy', 'cut', 'selectstart', 'dragstart']) {
    assert.strictEqual(counts[type], 1, `${type} listener must be registered once`);
  }
});

test('rule stats are buffered and written once', () => {
  const h = load({ querySelector: () => null });
  let writes = 0;
  const store = {};
  h.sandbox.GM_getValue = (k, d) => (k in store ? store[k] : d);
  h.sandbox.GM_setValue = (k, v) => {
    store[k] = v;
    writes += 1;
  };
  h.api.bumpStat('rule-a', 'ok');
  h.api.bumpStat('rule-a', 'ok');
  h.api.bumpStat('rule-b', 'fail');
  assert.strictEqual(writes, 0, 'no storage write per rule');
  h.api.flushStats();
  assert.strictEqual(writes, 1, 'one write per flush');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(store.sl_stats)), {
    rules: { 'rule-a': { ok: 2, fail: 0 }, 'rule-b': { ok: 0, fail: 1 } },
  });
  h.api.flushStats();
  assert.strictEqual(writes, 1, 'empty flush is a no-op');
});

test('readGlobal removes the data attribute after reading', async () => {
  const h = load({ querySelector: () => null });
  const attrs = {};
  h.doc.documentElement.getAttribute = (k) => (k in attrs ? attrs[k] : null);
  h.doc.documentElement.setAttribute = (k, v) => {
    attrs[k] = v;
  };
  h.doc.documentElement.removeAttribute = (k) => {
    delete attrs[k];
  };
  h.doc.documentElement.appendChild = () => {};
  h.doc.createElement = () => ({
    set textContent(_v) {
      attrs['data-rg-p'] = JSON.stringify({ ok: 1 });
    },
    remove() {},
  });
  const value = await h.api.readGlobal('p', () => true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(value)), { ok: 1 });
  assert.deepStrictEqual(attrs, {}, 'no data-rg attribute left on <html>');
});

test('anti-adblock modal is swept even in Cloudflare quiet mode', async () => {
  let removed = 0;
  const text = 'Adblocker detected — please disable your adblocker for this domain. ' + 'x'.repeat(700);
  const modal = {
    textContent: text,
    innerText: text,
    offsetParent: {},
    remove() { removed += 1; },
  };
  const h = load({
    querySelector: (sel) => (sel.includes('cf-turnstile-response') ? { value: '' } : null),
    querySelectorAllOverride: [modal],
  });
  h.api.syncChallengeState();
  assert.strictEqual(h.api.standbyState().quiet, true);
  h.api.removeAdblockBanners();
  await new Promise((resolve) => setTimeout(resolve, 700));
  assert.strictEqual(removed, 1, 'quiet mode must not block the DOM-only sweep');
});

test('srnky adblock modal is swept even when main() stops for a challenge', async () => {
  let removed = 0;
  const text = 'Adblocker detected — please disable your adblocker for this domain';
  const modal = {
    textContent: text,
    innerText: text,
    offsetParent: {},
    remove() { removed += 1; },
  };
  const h = load({
    href: 'https://srnky.com/nLSUKw',
    cf: true,
    querySelector: () => null,
    querySelectorAllOverride: [modal],
  });
  await h.api.main();
  await new Promise((resolve) => setTimeout(resolve, 700));
  assert.strictEqual(removed, 1, 'modal must be removed before the CF early return');
});

test('removeAdblockBanners installs one observer and skips oversized wrappers', async () => {
  let removed = 0;
  const banner = {
    textContent: 'Please disable your adblocker to continue',
    innerText: 'Please disable your adblocker to continue',
    offsetParent: {},
    remove() {
      removed += 1;
    },
  };
  const wrapper = {
    textContent: 'x'.repeat(2500),
    innerText: 'Please disable your adblocker to continue',
    offsetParent: {},
    remove() {
      removed += 1;
    },
  };
  const h = load({ querySelector: () => null, querySelectorAllOverride: [banner, wrapper] });
  let observers = 0;
  const OrigMO = h.sandbox.MutationObserver;
  h.sandbox.MutationObserver = function (cb) {
    observers += 1;
    return new OrigMO(cb);
  };
  h.api.removeAdblockBanners();
  h.api.removeAdblockBanners();
  await new Promise((resolve) => setTimeout(resolve, 700));
  assert.strictEqual(observers, 1, 'one observer per page');
  assert.strictEqual(removed, 1, 'only the real banner is removed');
});

test('findByText pre-filters by text before checking layout visibility', () => {
  let styleChecks = 0;
  const makeLink = (text) => ({
    tagName: 'A',
    className: '',
    disabled: false,
    hidden: false,
    textContent: text,
    innerText: text,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 50, height: 20 }),
  });
  const anchors = Array.from({ length: 50 }, (_, i) => makeLink(`Article ${i}`));
  anchors.push(makeLink('Get Link'));
  const h = load({
    href: 'https://example.com/blog',
    querySelector: () => null,
    querySelectorAllOverride: anchors,
  });
  h.sandbox.getComputedStyle = () => {
    styleChecks += 1;
    return { visibility: 'visible', display: 'block', opacity: '1' };
  };
  h.doc.body.innerText = 'Please wait while generating link';
  assert.strictEqual(h.api.looksLikeShortlink(), true);
  assert.strictEqual(styleChecks, 1, 'only the text-matching candidate triggers getComputedStyle');
});

test('solveMathCaptcha ignores dates/resolutions and prefers captcha container scope', () => {
  const input = {
    value: '',
    dispatchEvent: () => true,
    closest: () => ({ innerText: 'Solve: 4 * 5 = ?' }),
  };
  const h = load({
    href: 'https://short.site.example/abc',
    querySelector: (sel) => (sel.includes('captcha') ? input : null),
  });
  h.doc.body.innerText = '2026-11-29 1920x1080 What is 1 + 1?';
  assert.strictEqual(h.api.solveMathCaptcha(), true);
  assert.strictEqual(input.value, '20', 'uses local captcha container instead of unrelated body text');

  const input2 = { value: '', dispatchEvent: () => true };
  const h2 = load({
    href: 'https://short.site.example/abc',
    querySelector: (sel) => (sel.includes('captcha') ? input2 : null),
  });
  h2.doc.body.innerText = 'Updated 2026-11-29 (1920x1080). What is 6 + 9?';
  assert.strictEqual(h2.api.solveMathCaptcha(), true);
  assert.strictEqual(input2.value, '15', 'skips ISO dates and screen resolutions');
});

test('queryShadowDeep caps total visited elements', () => {
  let reachedLateShadow = false;
  const elements = Array.from({ length: 5005 }, (_, i) =>
    i === 5003
      ? {
          shadowRoot: {
            querySelector: () => {
              reachedLateShadow = true;
              return { href: 'https://dest.example/late' };
            },
            querySelectorAll: () => [],
          },
        }
      : {},
  );
  const h = load({
    href: 'https://network-loop.com/?u=1',
    querySelector: () => null,
    querySelectorAllOverride: elements,
  });
  assert.strictEqual(h.api.queryShadowDeep('a#pb_2'), null);
  assert.strictEqual(reachedLateShadow, false, 'element cap must stop traversal before 5003 elements');
});

test('handleManualCaptcha ignores .disabled anchor before captcha is solved', async () => {
  let clicked = 0;
  const disabledLink = {
    tagName: 'A',
    className: 'btn get-link disabled',
    hidden: false,
    innerText: 'Get Link',
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 80, height: 24 }),
    scrollIntoView() {},
    dispatchEvent: () => {
      clicked += 1;
      return true;
    },
  };
  const h = load({
    href: 'https://short.site.example/abc',
    querySelector: (sel) => (sel.includes('.get-link') && !sel.includes(':not(.disabled)') ? disabledLink : null),
    querySelectorAllOverride: [disabledLink],
  });
  h.sandbox.grecaptcha = {};
  const origSetTimeout = h.sandbox.setTimeout;
  // Fast-forward the 60s manual captcha poll loop in test
  let ticks = 0;
  h.sandbox.setTimeout = (fn) => {
    ticks += 1;
    if (ticks > 2) h.sandbox.Date = { now: () => 9999999999999 };
    fn();
    return 0;
  };
  try {
    const ok = await h.api.handleManualCaptcha();
    assert.strictEqual(ok, false);
    assert.strictEqual(clicked, 0, 'must never click an anchor with .disabled class');
  } finally {
    h.sandbox.setTimeout = origSetTimeout;
  }
});

test('handleAdLinkFly skips # anchor href and continues retry loop', async () => {
  let calls = 0;
  const field = { value: 'tok', closest: () => ({ querySelectorAll: () => [] }) };
  const h = load({
    href: 'https://short.site.example/abc',
    querySelector: (sel) => {
      if (sel.includes('ad_form_data')) return field;
      if (sel.includes('a.get-link')) return { href: 'https://short.site.example/abc#' };
      return null;
    },
  });
  h.sandbox.setTimeout = (fn) => { fn(); return 0; };
  h.setFetch(() => {
    calls += 1;
    return Promise.resolve({
      json: () => Promise.resolve(calls >= 2 ? { url: 'https://dest.example/adl' } : {}),
      clone: () => ({ text: () => Promise.resolve('') }),
    });
  });
  const ok = await h.api.handleAdLinkFly();
  assert.strictEqual(ok, true);
  assert.ok(h.navs.includes('https://dest.example/adl'));
  assert.ok(calls >= 2, 'must retry after ignoring sameAsCurrent # link');
});

test('handleImageHost keeps overlay element that contains the main image', async () => {
  let wrapperRemoved = 0;
  let backdropRemoved = 0;
  const imgOverlay = {
    querySelector: (sel) => (sel.includes('img.main-image') ? { src: 'https://img.example/pic.jpg' } : null),
    remove() { wrapperRemoved += 1; },
  };
  const backdrop = {
    querySelector: () => null,
    remove() { backdropRemoved += 1; },
  };
  const h = load({
    href: 'https://imgbb.com/abc',
    querySelector: (sel) => (sel === 'img.main-image' ? { src: 'https://img.example/pic.jpg' } : null),
    querySelectorAllOverride: [imgOverlay, backdrop],
  });
  const ok = await h.api.handleImageHost();
  assert.strictEqual(ok, true);
  assert.strictEqual(wrapperRemoved, 0, 'overlay wrapping the image must not be removed');
  assert.ok(backdropRemoved >= 1, 'unrelated backdrop is still removed');
  assert.ok(h.navs.includes('https://img.example/pic.jpg'));
});

test('handlePasteExtract skips social links and network-capture rejects social/ftp URLs', async () => {
  const h = load({
    href: 'https://pastebin.com/xyz',
    bodyText: 'Follow https://twitter.com/user and download https://dest.example/file.zip',
  });
  assert.strictEqual(await h.api.handlePasteExtract(), true);
  assert.deepStrictEqual(h.navs, ['https://dest.example/file.zip']);

  const h2 = load({ href: 'https://short.site.example/abc', querySelector: () => null });
  h2.sandbox.fetch = () =>
    Promise.resolve({
      clone: () => ({ text: () => Promise.resolve('{"destination":"https://x.com/post","final":"ftp://files.example/a"}') }),
      json: () => Promise.resolve(null),
    });
  h2.api.installNetworkDestCapture();
  await h2.sandbox.fetch('https://short.site.example/api');
  await new Promise((r) => setTimeout(r, 10));
  assert.strictEqual(await h2.api.handleNetworkCapture(), false);
  assert.strictEqual(h2.navs.length, 0);
});

test('disableNetCapture resets capture flag and does not touch XHR.open', () => {
  const h = load({ href: 'https://short.site.example/abc' });
  const origOpen = h.sandbox.XMLHttpRequest.prototype.open;
  const origFetch = h.sandbox.fetch;
  h.api.installNetworkDestCapture();
  assert.strictEqual(h.sandbox.XMLHttpRequest.prototype.open, origOpen, 'XHR.open stays untouched');
  assert.notStrictEqual(h.sandbox.fetch, origFetch);
  h.api.disableNetCapture();
  assert.strictEqual(h.sandbox.__slNetCapturing, false);
  assert.strictEqual(h.sandbox.fetch, origFetch);
  h.api.installNetworkDestCapture();
  assert.notStrictEqual(h.sandbox.fetch, origFetch, 'can re-install after clean disable');
});

test('cloudflareChallenging recognizes solved response input without widget API', () => {
  const h = load({
    href: 'https://example.com/',
    querySelector: (sel) => (sel.includes('cf-turnstile-response') ? { value: 'cf-token-123' } : null),
  });
  assert.strictEqual(h.api.cloudflareChallenging(), false);
});
