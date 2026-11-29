'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./helpers/harness');

function armHooks(h) {
  h.sandbox.open = function originalOpen() {};
  const orig = {
    open: h.sandbox.open,
    setTimeout: h.sandbox.setTimeout,
    setInterval: h.sandbox.setInterval,
    fetch: h.sandbox.fetch,
    xhrOpen: h.sandbox.XMLHttpRequest.prototype.open,
    xhrSend: h.sandbox.XMLHttpRequest.prototype.send,
  };
  h.api.prepareBoost();
  h.api.enableBoost();
  h.api.blockPopups();
  h.api.restoreFocus();
  h.api.installNetworkDestCapture();
  return orig;
}

test('interstitial tardio: stand-by completo desinstala todos os hooks', () => {
  const h = load({ href: 'https://example.com/' });
  const orig = armHooks(h);

  assert.notStrictEqual(h.sandbox.setTimeout, orig.setTimeout, 'boost deve instalar o wrapper');
  assert.notStrictEqual(h.sandbox.fetch, orig.fetch, 'net capture deve instalar o wrapper');
  assert.notStrictEqual(h.sandbox.open, orig.open, 'blockPopups deve instalar o wrapper');
  assert.strictEqual(h.doc.hidden, false, 'focus lock aplicado');

  h.doc.getElementById = (id) => (id === 'cf-challenge-running' ? { id } : null);
  const stop = h.api.syncChallengeState();

  assert.strictEqual(stop, true, 'interstitial deve parar o script');
  assert.strictEqual(h.api.standbyState().standby, true);
  assert.strictEqual(h.api.standbyState().quiet, true);
  assert.strictEqual(h.sandbox.setTimeout, orig.setTimeout, 'boost deve ser removido');
  assert.strictEqual(h.sandbox.setInterval, orig.setInterval, 'boost de interval deve ser removido');
  assert.strictEqual(h.sandbox.fetch, orig.fetch, 'net capture deve ser removido');
  assert.strictEqual(h.sandbox.XMLHttpRequest.prototype.open, orig.xhrOpen);
  assert.strictEqual(h.sandbox.XMLHttpRequest.prototype.send, orig.xhrSend);
  assert.strictEqual(h.sandbox.open, orig.open, 'window.open deve ser restaurado');
  assert.strictEqual(
    Object.getOwnPropertyDescriptor(h.doc, 'hidden'),
    undefined,
    'focus lock em hidden deve ser removido',
  );
  assert.strictEqual(
    Object.getOwnPropertyDescriptor(h.doc, 'hasFocus'),
    undefined,
    'hasFocus deve ser restaurado',
  );
});

test('interstitial tardio: goto() recusa navegação', () => {
  const h = load({ href: 'https://example.com/' });
  h.doc.getElementById = (id) => (id === 'cf-challenge-running' ? { id } : null);
  h.api.syncChallengeState();

  assert.strictEqual(h.api.goto('https://destination.example/x'), false);
  assert.strictEqual(h.loc.navs.length, 0, 'não deve navegar durante o desafio');
  assert.strictEqual(h.api.trace.refusals.at(-1).reason, 'cloudflare challenge stand-by');
});

test('turnstile tardio: silencia os hooks mas mantém as regras ativas', () => {
  const h = load({ href: 'https://example.com/' });
  const orig = armHooks(h);

  h.doc.querySelector = (sel) => (sel.includes('.cf-turnstile') ? { className: 'cf-turnstile' } : null);
  const stop = h.api.syncChallengeState();

  assert.strictEqual(stop, false, 'widget não deve parar as regras');
  assert.strictEqual(h.api.standbyState().standby, false);
  assert.strictEqual(h.api.standbyState().quiet, true);
  assert.strictEqual(h.sandbox.setTimeout, orig.setTimeout, 'boost deve ser removido sob o widget');
  assert.strictEqual(h.sandbox.setInterval, orig.setInterval);
  assert.strictEqual(h.sandbox.fetch, orig.fetch, 'net capture deve ser removido sob o widget');
  assert.strictEqual(h.sandbox.open, orig.open, 'window.open deve ser restaurado sob o widget');
  assert.strictEqual(
    Object.getOwnPropertyDescriptor(h.doc, 'hidden'),
    undefined,
    'focus lock deve ser removido sob o widget',
  );
  assert.strictEqual(
    h.api.goto('https://destination.example/x'),
    true,
    'regras ainda podem navegar sob o widget (captcha-manual etc.)',
  );
  assert.strictEqual(h.loc.navs.length, 1);
});

test('hooks já em stand-by não são reinstalados', () => {
  const h = load({ href: 'https://example.com/' });
  const origFetch = h.sandbox.fetch;
  h.doc.getElementById = (id) => (id === 'cf-challenge-running' ? { id } : null);
  h.api.syncChallengeState();

  const before = h.sandbox.setTimeout;
  h.api.prepareBoost();
  h.api.blockPopups();
  h.api.restoreFocus();
  h.api.installNetworkDestCapture();

  assert.strictEqual(h.sandbox.setTimeout, before, 'prepareBoost deve ser no-op em stand-by');
  assert.strictEqual(h.sandbox.open, undefined, 'blockPopups deve ser no-op em stand-by');
  assert.strictEqual(
    Object.getOwnPropertyDescriptor(h.doc, 'hidden'),
    undefined,
    'restoreFocus deve ser no-op em stand-by',
  );
  assert.strictEqual(h.sandbox.fetch, origFetch, 'net capture deve ser no-op em stand-by');
});

test('watchForChallenge é idempotente e não observa páginas comuns', async () => {  const normal = load({ href: 'https://example.com/' });
  let observers = 0;
  const OrigMO = normal.sandbox.MutationObserver;
  normal.sandbox.MutationObserver = function (...args) {
    observers += 1;
    return new OrigMO(...args);
  };
  await normal.api.main();
  assert.strictEqual(observers, 0, 'página comum não pode criar MutationObserver');

  const shortish = load({
    href: 'https://example.com/go',
    querySelector: (sel) => (sel.includes('go-link') ? { id: 'go-link' } : null),
  });
  let shortObservers = 0;
  const OrigMO2 = shortish.sandbox.MutationObserver;
  shortish.sandbox.MutationObserver = function (...args) {
    shortObservers += 1;
    return new OrigMO2(...args);
  };
  shortish.api.watchForChallenge();
  shortish.api.watchForChallenge();
  assert.strictEqual(shortObservers, 1, 'watchdog deve ser instalado uma única vez');
});

test('turnstile moderno: input cf-turnstile-response silencia os hooks', () => {
  const h = load({ href: 'https://example.com/' });
  const orig = armHooks(h);

  h.doc.querySelector = (sel) => (sel.includes('cf-turnstile-response') ? { name: 'cf-turnstile-response' } : null);
  const stop = h.api.syncChallengeState();

  assert.strictEqual(stop, false, 'widget não deve parar as regras');
  assert.strictEqual(h.api.standbyState().quiet, true);
  assert.strictEqual(h.sandbox.setTimeout, orig.setTimeout, 'boost deve ser removido sob o widget');
  assert.strictEqual(h.sandbox.fetch, orig.fetch, 'net capture deve ser removido sob o widget');
  assert.strictEqual(h.sandbox.open, orig.open, 'window.open deve ser restaurado sob o widget');
  assert.strictEqual(
    Object.getOwnPropertyDescriptor(h.doc, 'hidden'),
    undefined,
    'focus lock deve ser removido sob o widget',
  );
});

test('turnstile moderno: iframe challenge-platform silencia os hooks', () => {
  const h = load({ href: 'https://example.com/' });
  const orig = armHooks(h);

  h.doc.querySelector = (sel) =>
    sel.includes('iframe[src*="challenge-platform"]')
      ? { src: 'https://challenges.cloudflare.com/challenge-platform/h/b/123' }
      : null;
  const stop = h.api.syncChallengeState();

  assert.strictEqual(stop, false, 'widget não deve parar as regras');
  assert.strictEqual(h.api.standbyState().quiet, true);
  assert.strictEqual(h.sandbox.setTimeout, orig.setTimeout, 'boost deve ser removido sob o widget');
  assert.strictEqual(h.sandbox.fetch, orig.fetch, 'net capture deve ser removido sob o widget');
});

test('solved captcha is not treated as an active challenge', () => {
  const h = load({ href: 'https://example.com/' });
  h.sandbox.grecaptcha = { getResponse: () => 'token' };
  h.doc.querySelector = () => ({});
  assert.strictEqual(h.api.cloudflareChallenging(), false);
});

test('turnstile widget API script alone must not stop the rules', () => {
  const h = load({ href: 'https://example.com/' });
  armHooks(h);
  h.doc.querySelector = (sel) =>
    sel.includes('turnstile/v0/api.js')
      ? { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js' }
      : null;
  assert.strictEqual(h.api.syncChallengeState(), false, 'widget API is not an interstitial');
});

test('turnstile via global: PAGE.turnstile silencia os hooks', () => {
  const h = load({ href: 'https://example.com/', querySelector: () => null });
  const orig = armHooks(h);

  h.sandbox.turnstile = {};
  const stop = h.api.syncChallengeState();

  assert.strictEqual(stop, false, 'widget não deve parar as regras');
  assert.strictEqual(h.api.standbyState().quiet, true);
  assert.strictEqual(h.sandbox.setTimeout, orig.setTimeout, 'boost deve ser removido sob o widget');
});

test('intersticial moderno: titulo "Verifying you are human" entra em stand-by total', () => {
  const h = load({ href: 'https://example.com/', title: 'Verifying you are human', querySelector: () => null });
  const orig = armHooks(h);

  const stop = h.api.syncChallengeState();

  assert.strictEqual(stop, true, 'intersticial deve parar o script');
  assert.strictEqual(h.api.standbyState().standby, true);
  assert.strictEqual(h.sandbox.setTimeout, orig.setTimeout, 'boost deve ser removido');
  assert.strictEqual(h.sandbox.fetch, orig.fetch, 'net capture deve ser removido');
});

test('main() entra em stand-by com titulo moderno de challenge e nao instala hooks', async () => {
  const h = load({
    href: 'https://short.example/go',
    title: 'Verify you are human',
    querySelector: (sel) => (sel.includes('go-link') ? { id: 'go-link' } : null),
  });
  const origSetTimeout = h.sandbox.setTimeout;

  await h.api.main();

  assert.strictEqual(h.navs.length, 0, 'nao deve navegar durante o desafio');
  assert.strictEqual(h.api.standbyState().standby, true);
  assert.strictEqual(h.sandbox.setTimeout, origSetTimeout, 'timers nao podem ser embrulhados sob challenge');
});

test('captchaPresent enxerga o Turnstile via global', () => {
  const h = load({ href: 'https://example.com/', querySelector: () => null });
  assert.strictEqual(h.api.captchaPresent(), false);
  h.sandbox.turnstile = {};
  assert.strictEqual(h.api.captchaPresent(), true, 'captcha-manual precisa esperar o Turnstile');
});

test('stand-by no load instala o watchdog para recuperar se o challenge sumir', async () => {
  const h = load({ href: 'https://example.com/', cf: true });
  let observers = 0;
  const OrigMO = h.sandbox.MutationObserver;
  h.sandbox.MutationObserver = function (...args) {
    observers += 1;
    return new OrigMO(...args);
  };
  await h.api.main();
  assert.strictEqual(h.api.standbyState().standby, true);
  assert.strictEqual(h.navs.length, 0, 'nao deve navegar durante o desafio');
  assert.strictEqual(observers, 1, 'watchdog instalado mesmo no early-return');
});

test('desafio que some sem navegar recarrega uma vez para retomar', async () => {
  let cb = null;
  const h = load({ href: 'https://example.com/', cf: true });
  h.sandbox.MutationObserver = function (fn) {
    cb = fn;
    this.observe = () => {};
    this.disconnect = () => {};
  };
  await h.api.main();
  assert.strictEqual(h.api.standbyState().standby, true);
  assert.ok(cb, 'watchdog instalado no early-return');

  let reloaded = 0;
  h.loc.reload = () => { reloaded += 1; };
  cb();
  assert.strictEqual(reloaded, 0, 'com challenge presente, sem reload');

  h.doc.getElementById = () => null;
  h.doc.documentElement.className = '';
  h.doc.title = 'Real page';
  h.doc.querySelector = () => null;
  cb();
  assert.strictEqual(reloaded, 1, 'challenge sumiu sem navegar: reload para retomar');
  cb();
  assert.strictEqual(reloaded, 1, 'guard impede segundo reload');
});

test('solved captcha with widget markup retained reloads to resume', async () => {
  let cb = null;
  const h = load({ href: 'https://example.com/', cf: true });
  h.sandbox.MutationObserver = function (fn) {
    cb = fn;
    this.observe = () => {};
    this.disconnect = () => {};
  };
  await h.api.main();
  let reloaded = 0;
  h.loc.reload = () => { reloaded += 1; };
  h.doc.getElementById = () => null;
  h.doc.documentElement.className = '';
  h.doc.title = 'Real page';
  h.sandbox.grecaptcha = { getResponse: () => 'token' };
  h.doc.querySelector = (sel) => (sel.includes('cf-turnstile-response') ? { value: 'token' } : null);
  cb();
  assert.strictEqual(reloaded, 1, 'solved widget must resume the rule loop');
});

test('widget no load em shortener: stand-by total com watchdog', async () => {
  const h = load({
    href: 'https://ouo.io/abc',
    title: 'ouo.io',
    querySelector: (sel) => (sel.includes('turnstile') ? { src: 'https://challenges.cloudflare.com/turnstile/api.js' } : null),
  });
  let observers = 0;
  const OrigMO = h.sandbox.MutationObserver;
  h.sandbox.MutationObserver = function (...args) {
    observers += 1;
    return new OrigMO(...args);
  };
  await h.api.main();
  assert.strictEqual(h.api.standbyState().standby, true);
  assert.strictEqual(h.navs.length, 0);
  assert.strictEqual(observers, 1, 'watchdog instalado para recuperar se o widget sumir');
});

test('bypass.tools com widget: quiet e service-last-resort avanca para adbypass.org', async () => {
  const h = load({
    href: 'https://bypass.tools/bypass?url=https://linkvertise.com/x',
    title: 'bypass.tools',
    querySelector: (sel) => (sel.includes('turnstile') ? { src: 'https://challenges.cloudflare.com/turnstile/api.js' } : null),
  });
  await h.api.main();
  assert.strictEqual(h.api.standbyState().standby, false, 'delegacao nao entra em stand-by total');
  assert.strictEqual(h.api.standbyState().quiet, true);
  assert.ok(
    h.navs.some((u) => u.startsWith('https://adbypass.org/bypass?bypass=')),
    `service-last-resort deve avancar, got: ${JSON.stringify(h.navs)}`,
  );
});

test('sem captcha: boost rapido (60x) em countdowns', async () => {
  const h = load({ href: 'https://example.com/', querySelector: () => null });
  assert.strictEqual(h.api.captchaPresent(), false);
  h.api.prepareBoost();
  h.api.enableBoost();
  const start = Date.now();
  await new Promise((r) => h.sandbox.setTimeout(r, 6000));
  const elapsed = Date.now() - start;
  assert.ok(elapsed < 300, `6000ms deviam virar ~100ms sem captcha, levaram ${elapsed}ms`);
});

test('com captcha: boost conservador (15x)', async () => {
  const h = load({ href: 'https://example.com/', querySelector: () => null });
  h.sandbox.turnstile = {};
  assert.strictEqual(h.api.captchaPresent(), true);
  h.api.prepareBoost();
  h.api.enableBoost();
  const start = Date.now();
  await new Promise((r) => h.sandbox.setTimeout(r, 6000));
  const elapsed = Date.now() - start;
  assert.ok(
    elapsed >= 350 && elapsed < 2000,
    `6000ms deviam virar ~400ms sob captcha, levaram ${elapsed}ms`,
  );
});

test('captcha tardio desliga o boost mas mantem os outros hooks', async () => {
  const h = load({ href: 'https://example.com/' });
  const orig = armHooks(h);
  assert.notStrictEqual(h.sandbox.setTimeout, orig.setTimeout, 'boost instalado');
  h.api.watchForChallenge();
  // reCAPTCHA injetado depois dos hooks: nao e Cloudflare, entao sem
  // stand-by/quiet -- so os timers voltam ao real.
  h.sandbox.grecaptcha = {};
  await new Promise((r) => setTimeout(r, 600));
  assert.strictEqual(h.sandbox.setTimeout, orig.setTimeout, 'boost desligado pelo captcha tardio');
  assert.notStrictEqual(h.sandbox.fetch, orig.fetch, 'net capture continua embrulhado');
  assert.strictEqual(h.api.standbyState().standby, false, 'sem stand-by total');
  assert.strictEqual(h.api.standbyState().quiet, false, 'sem quiet: so o boost cai');
});
