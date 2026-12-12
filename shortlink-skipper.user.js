// ==UserScript==
// @name         Shortlink Skipper
// @namespace    https://github.com/LucianoSkx
// @version      1.14.24
// @description  Automatically skips link shorteners: speeds up countdowns, clicks final buttons, extracts the destination from the URL, blocks popups and anti-adblock warnings.
// @author       Luciano
// @license      MIT
// @match        *://*/*
// @exclude      *://*.google.*/*
// @exclude      *://*.google.com/*
// @exclude      *://mail.google.com/*
// @exclude      *://*.gmail.com/*
// @exclude      *://*.googlemail.com/*
// @exclude      *://*.youtube.com/*
// @exclude      *://*.youtube-nocookie.com/*
// @exclude      *://*.recaptcha.net/*
// @exclude      *://*.hcaptcha.com/*
// @exclude      *://*.cloudflare.com/*
// @exclude      *://*.microsoft.com/*
// @exclude      *://*.outlook.com/*
// @exclude      *://*.live.com/*
// @exclude      *://*.hotmail.com/*
// @exclude      *://*.yahoo.com/*
// @exclude      *://*.icloud.com/*
// @exclude      *://*.paypal.com/*
// @exclude      *://*.itau.com.br/*
// @exclude      *://*.bb.com.br/*
// @exclude      *://*.bradesco.com.br/*
// @exclude      *://*.caixa.gov.br/*
// @exclude      *://*.nubank.com.br/*
// @exclude      *://*.santander.com.br/*
// @run-at       document-start
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @grant        GM_setClipboard
// @grant        GM_openInTab
// @downloadURL  https://github.com/LucianoSkx/shortlink-skipper/raw/main/shortlink-skipper.user.js
// @updateURL    https://github.com/LucianoSkx/shortlink-skipper/raw/main/shortlink-skipper.user.js
// @connect      trw.lat
// @connect      bypass.tools
// @connect      adbypass.org
// @connect      bypass.city
// @connect      api.rekonise.com
// @connect      bypass.link
// ==/UserScript==

(function () {
  'use strict';

  const PAGE = unsafeWindow;
  let VERBOSE = GM_getValue('verbose', false);

  // Decision trace: one structured record of what the engine saw and did on
  // this page load. Detection writes markers, the rule loop stamps the winning
  // rule, goto() records navigations and refusals with reasons. Dumped by
  // main(); makes "why did it act / why didn't it" answerable from logs.
  const TRACE = {
    host: null,
    detected: false,
    detectionHits: [],
    score: 0,
    rule: null,
    candidates: [],
    navigations: [],
    refusals: [],
    durationMs: null,
  };

  const EXCLUDE_HOSTS = [
    /(^|\.)google\./,
    /(^|\.)gmail\.com$/,
    /(^|\.)googlemail\.com$/,
    /(^|\.)youtube\.com$/,
    /(^|\.)youtube-nocookie\.com$/,
    /(^|\.)recaptcha\.net$/,
    /(^|\.)hcaptcha\.com$/,
    /(^|\.)cloudflare\.com$/,
  ];

  const SHORTLINK_HINTS =
    /please wait|generating link|your link is (almost )?ready|will be redirected|shortened|skip ad|continue to (your )?(destination|link)|click here to continue/i;

  const GO_LINK_FORM = 'form#go-link, form.go-link, form[id*="go-link"], form[class*="go-link"]';

  const BUTTON_TEXTS =
    /(\b(get|show|open|unlock)\s+(the\s+)?(final\s+)?link\b|\bget\s+link\b|^continue$|^skip$|^skip ad$|^proceed$|click here to continue|verif(y|ication) complete)/i;

  const DEST_PARAMS = [
    'url', 'u', 'go', 'target', 'dest', 'destination', 'redirect',
    'redirect_uri', 'redirect_url', 'r', 'redir', 'link', 'out', 'to',
    'continue', 'next', 'forward', 'jump', 's', 'safe', 'shortid', 'id',
    'v', 'oldurl',
  ];

  const ADBLOCK_BANNER =
    /(disable|turn off|deactivate).{0,24}ad.?block|ad.?block(er)? (is |was )?(detect|enabled|activ)|ad.?blocker detected|we.{0,10}ve detected.{0,20}ad.?block|whitelist (us|this site)/i;

  const TASK_WALL_HINTS =
    /spend\s+\d+\s*(minutes?|seconds?)\s+on\s+(the\s+)?(website|site)|visit\s+(multiple|several)\s+pages|come\s+back\s+to\s+this\s+page|complete\s+the\s+verification\s+process\s+in\s+the\s+other\s+tab|complete\s+the\s+actions\s+and\s+unlock\s+the\s+link|steps?\s+completed\s+\d+\s*\/\s*\d+|please\s+like\s+and\s+subscri/i;

  const OUO_HOST = /(^|\.)ouo\.(io|press|today)$|(^|\.)uii\.io$/;
  const ADFOC_FAMILY =
    /(^|\.)(adfoc\.us|adf\.ly|clk\.sh|shrink\.pe)$/;
  const AYLINK_HOST =
    /(^|\.)(aylink\.co|yindex\.xyz|gitizle\.vip|uzunversiyon\.xyz|shtms\.co|gitlink\.pro)$/;
  const BCVC_HOST = /(^|\.)(bcvc\.(live|xyz|go)|bcvcgo\.xyz)$/;
  const SKIP_BUTTON_HOST = /(^|\.)hurirk\.net$/;
  const CLOSE_INTERSTITIAL_HOST = /(^|\.)ppcnt\.net$/;
  const REKONISE_HOST = /(^|\.)rekonise\.com$/;
  const MBOOST_HOST = /(^|\.)mboost\.me$/;
  const LOOTLABS_HOST = /(^|\.)links\.lootlabs\.gg$/;
  const LOOTLINK_HOST = /(^|\.)(loot-link\.com|loot-links\.com|lootlink\.org|lootlinks\.co|lootlinks\.com|loot-labs\.com|lootlabs\.com|lootlabs\.gg|lootboost\.net|fast-links\.org|link-hub\.net|ultra-links\.net|megalnk\.com|drlinker\.com|lootdest\.(?:info|org|com)|links-loot\.com|linksloot\.net|(?:bleleadersto|tonordersitye|daughablelea|mdlinkshub|eofmukindwo|realiukzemydre|kmendation)\.com|links\.lootlabs\.gg)$/;
  const BSTLAR_HOST = /(^|\.)bstlar\.com$/;
  const LINKVERTISE_HOST = /(^|\.)linkvertise\.(com|net)$/;
  const ADLINKFLY_HOSTS =
    /(^|\.)(shortly\.xyz|shortmoz\.link|wadooo\.com|lnk\.news|uiz\.io|uiz\.app|tik\.lat|tlkm\.id|sfile\.(mobi|co)|skiplink\.io|link-to\.net|gplinks\.in|paster\.so|pixls\.co|socialwolvez\.com|xslinks\.com|apkpsp\.com|shrinkbixby\.com|urlike\.net)$/;
  const TOKEN_HOST = /(^|\.)(tpi\.li|oii\.la|tei\.ai|tii\.ai|iir\.ai|oko\.sh)$/;
  const ZAFREE_HOST = /(^|\.)za\.(gl|uy)$/;
  // Curated from adsbypasser's src/sites (BSD-2-Clause) -- families our generic
  // rules already handle once the gate lets them through.
  const EXTRA_SHORTENER_HOSTS =
    /(^|\.)(1ink\.cc|a2zapk\.io|a2zapk\.dev|adshnk\.com|ashnk\.com|shrink-service\.it|anchoreth\.com|bcvc\.ink|binbox\.io|blogmado\.com|cpmlink\.net|cuttty\.com|cuty\.io|exeo\.app|exeygo\.com|exe\.io|exe-urls\.com|exnion\.com|fir3\.net|f95zone\.to|get-click2\.blogspot\.com|go\.linkify\.ru|goo\.st|gplinks\.(co|com)|gplinks\.in|hen-tay\.net|icutlink\.com|imagetwist\.netlify\.app|javlibrary\.com|kimochi\.info|kingofshrink\.com|linegee\.net|linkpoi\.me|linkshrink\.net|lnk2\.cc|lolinez\.com|mangalist\.org|network-loop\.com|nmac\.to|otomi-games\.com|preview\.rlu\.ru|ryuugames\.com|similarsites\.com|simpcity\.cr|stfly\.me|stly\.link|supercheats\.com|swzz\.xyz|thinfi\.com|tribuntekno\.com|tutwuri\.id|urlcash\.com|urlgalleries\.net|zegtrends\.com|link\.turkdown\.com|softurl\.in|shrinkme\.io|droplink\.co|lksfy\.in|vplink\.in|linkshortify\.in|shrinkforearn\.in|indianshortner\.com|dekhe\.click|clk\.wiki|clk\.kim|clk\.sh|bst\.gg|v\.gd|paster\.gg|rinku\.pro|lockr\.(?:so|net|to)|subfinal\.com|forumdinheiro\.com|guis2\.com|tarviral\.com|umconto\.com|ppcnt\.net|aii\.sh|apkadmin\.com|avnsgames\.com|bit\.ly|blog\.adlink\.click|datanodes\.to|en\.mrproblogger\.com|filekeeper\.net|fuckingfast\.co|horrorpay\.online|hurirk\.net|loot-reward\.com|cloud\.unblockedgames\.world|cloudfam\.io|filespayouts\.com|inshorturl\.in|mahitimanch\.in|shrinkme\.click|toolkit\.inshorturl\.com|uiil\.ink|vexfile\.com|zdrive\.to|cuturl\.cc|aknewz\.xyz|aradmag\.online|financeehelp\.com|cloudhostt\.com|financeguidz\.com|techbixby\.com|loanbixby\.com|jobzhub\.store|lnbz\.la|nerventualken\.com|safelinkearn\.com|speedy-links\.com|toolskitpro\.net|xut\.io|textfrog\.com|eduify\.app|gamescrate\.app|fc-lc\.xyz|oii\.io|themezon\.net|intercelestial\.com|pahe\.plus|djxmaza\.in|smartfeecalculator\.com|gujjukhabar\.in|pdfhindibook\.com|invest\.datapendidikan\.com|crm\.urlwebsite\.com|go\.fakta\.id|www\.up-4ever\.net|geekgrove\.net|www\.file-upload\.org|upfilesgo\.com)$/;
  const IMAGE_HOSTS =
    /(^|\.)(bayimg\.com|beeimg\.com|casimages\.com|cloudgallery\.net|croea\.com|cubeupload\.com|depic\.me|directupload\.eu|dpic\.me|fastpic\.org|fikfok\.net|fotosik\.pl|goonbox\.cr|hostpic\.org|ibb\.co|im\.ge|imagebam\.com|imageban\.ru|imagehaha\.com|imagenetz\.de|imagenpic\.com|imageshack\.com|imageshimage\.com|imagetwist\.com|imageup\.ru|imagevenue\.com|imagexport\.com|imgair\.net|imgbase\.ru|imgbb\.com|imgblaze\.net|imgbox\.com|imgfira\.cc|imgfrost\.net|imgouhmde\.sbs|imgouskel\.sbs|imghit\.com|imgo\.info|imgpv\.com|imgpulse\.top|imgtraffic\.com|imgxxt\.in|imx\.to|keptarolo\.hu|lookmyimg\.com|noelshack\.com|orangepix\.is|picforall\.eu|pic-upload\.de|2i\.(cz|sk)|pixsera\.net|3xpla\.net|3xplanet\.(net|xyz)|picstate\.com|pilot007\.org|pimpandhost\.com|pixfy\.cfd|pixhost\.cc|pixhost\.to|pixho\.st|pixxxels\.cc|postimages\.org|postimg\.cc|rintor\.space|shotcan\.com|trafficimage\.club|turboimagehost\.com|vipr\.im|3xplanet\.com)$/;
  const FILE_HOSTS =
    /(^|\.)(safefileku\.com|apunkasoftware\.net|thefileslocker\.net|gofile\.download|katfile\.(vip|co|com)|keeplinks\.org|mirrored\.to|multiup\.io|uploadhaven\.com|uploadrar\.com|usersdrive\.com|mega4upload\.net|uploady\.io|upfilesgo\.com|upfiles\.app|modsfire\.com|dailyuploads\.net|jioupload\.link|jioupload\.com|cloudfam\.io|frdl\.io|freedl\.ink|fredl\.ru|frdl\.is|rapidgator\.net)$/;
  const WP_CONTENT_LOCK_HOST =
    /(^|\.)(ssdhostting\.com|rvpaste\.com|shrinkbixby\.com)$/;
  const SETC_FORM = 'form#setc';
  const BYPASS_SERVICE_URL =
    /^https?:\/\/(?:(?:loot-link\.com|loot-links\.com|lootlink\.org|lootlinks\.co|lootlinks\.com|loot-labs\.com|lootlabs\.com|lootlabs\.gg|lootboost\.net|fast-links\.org|link-hub\.net|ultra-links\.net|megalnk\.com|drlinker\.com|lootdest\.(?:info|org|com)|links-loot\.com|linksloot\.net|(?:bleleadersto|tonordersitye|daughablelea|mdlinkshub|eofmukindwo|realiukzemydre|kmendation)\.com)\/s[\/?].+|linkvertise\.(?:com|net)\/.+|links\.lootlabs\.gg\/.+|(?:work\.ink|work-direct\.ink|workink\.(?:net|one|me)|link-unlock\.com|lockr\.(?:so|net|to)|mboost\.me|sub2get\.com|ytsubme\.com|esohasl\.net|rbscripts\.net|link\.rbscripts\.net|cuty\.io|unlocknow\.net|sub2unlock\.(?:com|io|net|online|top)|sub4unlock\.(?:com|io|pro)|social-unlock\.com|key-access\.co|discordlink\.cc|link-target\.(?:net|org)|vip-linknetwork\.com|link-to\.net|paster\.so|paster\.gg|gplinks\.in)\/.+)/;
  // Matches whole host labels, never substrings: "x.com" must not catch
  // netflix.com/dropbox.com/box.com, which a bare substring alternation did.
  const INFRA_HOST =
    /(^|\.)(googleapis|gstatic|jsdelivr|unpkg|cdnjs|cloudflare|fontawesome|jquery|bootstrapcdn|w3\.org|schema\.org|gravatar|recaptcha|hcaptcha|youtube|youtu\.be|vimeo|dailymotion|twitch|spotify|soundcloud|doubleclick|googlesyndication|googletagmanager|google-analytics|adservice|adsystem|amazon-adsystem|facebook|fbcdn|instagram|cdninstagram|twitter|x\.com|twimg|tiktok|pinterest|reddit|telegram|t\.me|discord|whatsapp|github|gitlab|codepen|stackexchange|wikipedia|trustpilot|patreon|ko-fi|buymeacoffee|opencollective|gumroad|wordpress)(\.|$)/i;

  function isInfraHost(value) {
    let host = String(value || '');
    try {
      host = new URL(host).hostname;
    } catch {
      host = host.replace(/:\d+$/, '');
    }
    return INFRA_HOST.test(host.toLowerCase());
  }

  const SOCIAL_HOST =
    /(^|\.)(twitter\.com|x\.com|facebook\.com|fb\.me|instagram\.com|tiktok\.com|youtube\.com|youtu\.be|discord\.gg|discord\.com|t\.me|telegram\.me|linkedin\.com|reddit\.com|pinterest\.com|bsky\.app)$/;

  // A payload pointing back into the same shortener network is an ad
  // rotation hop, never the final destination: boost.ink pages embed a
  // bst.gg campaign URL that redirects back to another boost.ink code,
  // which ping-ponged forever (observed live) instead of arriving.
  const SAME_NETWORK_HOST = /(^|\.)(boost\.ink|bst\.gg)$/;

  function disabled() {
    const off = GM_getValue('disabled_hosts', {});
    return Boolean(off[location.host]);
  }

  function log(...args) {
    if (!VERBOSE) return;
    console.log(`%c[ShortlinkSkipper]`, 'color:#7c4dff;font-weight:bold', new Date().toLocaleTimeString(), ...args);
  }

  function excluded() {
    const host = location.host.toLowerCase();
    return EXCLUDE_HOSTS.some((re) => re.test(host));
  }

  // A page asking for a password is never a shortener page to accelerate:
  // a false-positive gate there would install timer/network hooks around
  // a login or checkout form. Bail before boost, capture and rules run.
  function hasPasswordField(doc = document) {
    try {
      return Boolean(doc.querySelector && doc.querySelector('input[type="password"]'));
    } catch {
      return false;
    }
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Reads a global variable from the page context. SECURITY: `name` MUST be a
  // fixed string literal supplied by our own code (e.g. readGlobal('p', ...)).
  // Never pass external/page-derived data as `name` -- it is interpolated into an
  // injected <script>, so a tainted value would become arbitrary code execution.
  async function readGlobal(name, valid) {
    if (typeof name !== 'string' || !/^[A-Za-z0-9_$]+$/.test(name)) return null;
    for (let i = 0; i < 40; i++) {
      try {
        const s = document.createElement('script');
        s.textContent = `document.documentElement.setAttribute('data-rg-${name}', JSON.stringify(typeof ${name} !== 'undefined' ? ${name} : null));`;
        document.documentElement.appendChild(s);
        s.remove();
      } catch (e) {
        // No usable DOM to inject into (e.g. documentElement rejected the
        // script): retrying for 8s cannot help -- bail out immediately.
        return null;
      }
      try {
        const attr = `data-rg-${name}`;
        const raw = document.documentElement.getAttribute(attr);
        if (raw) {
          document.documentElement.removeAttribute(attr);
          const v = JSON.parse(raw);
          if (valid ? valid(v) : v) return v;
        }
      } catch (e) {}
      await sleep(200);
    }
    return null;
  }

  async function waitFor(test, timeout = 15000, interval = 250) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      let found = null;
      try {
        found = typeof test === 'function' ? test() : document.querySelector(test);
      } catch {}
      if (found) return found;
      await sleep(interval);
    }
    return null;
  }

  function isDisabledControl(el) {
    if (!el || el.disabled || el.hidden) return true;
    if (el.getAttribute?.('aria-disabled') === 'true') return true;
    if (el.classList?.contains('disabled')) return true;
    return typeof el.className === 'string' && /(^|\s)disabled(\s|$)/.test(el.className);
  }

  function visible(el) {
    if (isDisabledControl(el)) return false;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function fireEvent(el, type, Ctor = MouseEvent) {
    el.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true, view: PAGE }));
  }

  function fireClick(el) {
    try {
      el.scrollIntoView({ block: 'center' });
    } catch {}
    const opts = { bubbles: true, cancelable: true, view: PAGE };
    el.dispatchEvent(new PointerEvent('pointerdown', opts));
    el.dispatchEvent(new PointerEvent('pointerup', opts));
    fireEvent(el, 'mousedown');
    fireEvent(el, 'mouseup');
    fireEvent(el, 'click');
  }

  function clickWhen(selector, timeout = 20000) {
    return waitFor(
      () => {
        const el = typeof selector === 'function' ? selector() : document.querySelector(selector);
        return visible(el) ? el : null;
      },
      timeout,
    ).then((el) => {
      if (el) {
        log('clicking', el.tagName, el.className || '');
        fireClick(el);
      }
      return Boolean(el);
    });
  }

  function findByText(pattern) {
    const candidates = [...document.querySelectorAll('button, a, input[type="submit"], input[type="button"], [role="button"], div[onclick], span[onclick]')];
    return candidates.find((el) => {
      // Pre-filter by text before visible() so normal pages do not pay
      // getComputedStyle/layout cost on hundreds of unrelated anchors.
      const raw = (el.textContent || el.innerText || el.value || '').trim();
      if (!raw || !pattern.test(raw)) return false;
      if (!visible(el)) return false;
      const label = (el.innerText || el.value || '').trim();
      return label && pattern.test(label);
    });
  }

  function decodeMaybe(value) {
    let current = String(value).trim();
    for (let i = 0; i < 3; i++) {
      if (/^https?:\/\//i.test(current)) break;
      let next = null;
      try {
        next = decodeURIComponent(current);
      } catch {}
      if (!next || next === current) {
        try {
          const b64 = current.replace(/-/g, '+').replace(/_/g, '/');
          const decoded = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
          if (/^[\x20-\x7e]+$/.test(decoded)) next = decoded;
        } catch {}
      }
      if (!next || next === current) break;
      current = next;
    }
    return current;
  }

  function sameAsCurrent(url) {
    try {
      const a = new URL(url);
      const b = new URL(location.href);
      return a.origin === b.origin && a.pathname === b.pathname && a.search === b.search;
    } catch {
      return true;
    }
  }

  function isPlausibleUrl(v) {
    try {
      const u = new URL(v);
      return (u.protocol === 'http:' || u.protocol === 'https:') && u.host.includes('.');
    } catch {
      return false;
    }
  }

  // A well-formed URL can still be a terrible destination. Live incidents
  // (trustpilot, gmail, wordpress.org followed as "destinations") all came
  // from caller-side filters with holes  -  validation is centralized here so
  // every current and future caller inherits the same bar for navigation.
  function validateDestination(v) {
    if (!isPlausibleUrl(v)) return { valid: false, confidence: 0, reason: 'not a plausible http(s) URL' };
    let host;
    try {
      host = new URL(v).hostname.toLowerCase();
    } catch {
      return { valid: false, confidence: 0, reason: 'unparseable URL' };
    }
    if (EXCLUDE_HOSTS.some((re) => re.test(host))) return { valid: false, confidence: 0, reason: 'excluded service as destination' };
    if (isInfraHost(host)) return { valid: false, confidence: 0, reason: 'infrastructure/tracking domain' };
    if (SOCIAL_HOST.test(host)) return { valid: false, confidence: 0, reason: 'social/review domain' };
    if (SAME_NETWORK_HOST.test(host)) return { valid: false, confidence: 0, reason: 'same-network shortlink as destination' };
    return { valid: true, confidence: 0.9, reason: 'plausible external destination' };
  }

  function isExternalDestination(raw, extraReject) {
    if (!validateDestination(raw).valid) return false;
    try {
      const host = new URL(raw).host.toLowerCase();
      if (host === location.host.toLowerCase()) return false;
      return extraReject ? !extraReject(host, raw) : true;
    } catch {
      return false;
    }
  }

  function goto(url) {
    const candidate = { url: String(url), rule: TRACE.rule };
    if (cfStandby) {
      candidate.reason = 'cloudflare challenge stand-by';
      TRACE.refusals.push(candidate);
      log('navigation refused: cloudflare challenge stand-by -', url);
      return false;
    }
    const verdict = validateDestination(url);
    candidate.reason = verdict.reason;
    if (!verdict.valid) {
      TRACE.refusals.push(candidate);
      log('navigation refused:', verdict.reason, '-', url);
      return false;
    }
    const target = new URL(url).href;
    if (sameAsCurrent(target)) {
      candidate.reason = 'same as current page';
      TRACE.refusals.push(candidate);
      return false;
    }
    // Redirect-chain state machine. Invariants:
    //   1. never navigate to the current destination  (sameAsCurrent above)
    //   2. never accept a cycle                       (target already visited)
    //   3. never allow an endless chain               (hop budget)
    // The entry URL is seeded once per tab so returning to it also counts as
    // a cycle (A->B->C->A).
    const KEY = 'sl_skipper_nav';
    let history = [];
    try {
      history = JSON.parse(sessionStorage.getItem(KEY) || '[]');
    } catch {}
    if (history.length === 0) {
      try {
        history.push(new URL(location.href).href);
      } catch {}
    }
    if (history.length > MAX_HOPS) {
      candidate.reason = `redirect chain exceeded ${MAX_HOPS} hops`;
      TRACE.refusals.push(candidate);
      log('redirect chain exceeded', MAX_HOPS, 'hops, aborting:', target);
      return false;
    }
    if (history.includes(target)) {
      candidate.reason = 'redirect loop (already visited)';
      TRACE.refusals.push(candidate);
      log('redirect loop detected, aborting:', target);
      return false;
    }
    history.push(target);
    try {
      // Keep one extra entry so the budget check can observe the overflow.
      sessionStorage.setItem(KEY, JSON.stringify(history.slice(-(MAX_HOPS + 1))));
    } catch {}
    candidate.hop = history.length;
    TRACE.navigations.push(candidate);
    log('going to', target, `(hop ${candidate.hop}/${MAX_HOPS})`);
    location.href = target;
    return true;
  }

  let _shortishCache = null;
  let _shortishCacheSig = null;
  // Change detector for the cache: text length plus element count. Reading
  // innerText forces layout and innerHTML serializes the whole body, and this
  // runs for every rule's when() on a shortish page.
  function shortishSignature(doc) {
    const body = doc.body;
    if (!body) return '0|0';
    const text = body.textContent !== undefined ? body.textContent : body.innerText;
    const nodes = body.getElementsByTagName
      ? body.getElementsByTagName('*').length
      : doc.querySelectorAll('*').length;
    return `${(text || '').length}|${nodes}`;
  }

  function looksLikeShortlink(doc = document) {
    if (doc === document && _shortishCache !== null) {
      if (shortishSignature(doc) === _shortishCacheSig) return _shortishCache;
      _shortishCache = null;
    }
    const hits = [];
    const structural = doc.querySelector(GO_LINK_FORM) ||
      doc.querySelector('input[name="ad_form_data"], #invisibleCaptchaShortlink, #wpsafegenerate, .wpsafelink-button');
    let result;
    if (structural) {
      hits.push(`structural: ${structural.id || structural.name || 'marker element'}`);
      result = true;
    } else {
      const text = (doc.body?.innerText || '').slice(0, 4000);
      let score = 0;
      if (SHORTLINK_HINTS.test(text)) { score += 1; hits.push('shortlink text hints'); }
      if (/wait\s+\d+\s+second|countdown|\d+\s*s(econd)?s?( left| remaining)/i.test(text)) { score += 1; hits.push('countdown text'); }
      try {
        if (findByText(BUTTON_TEXTS)) { score += 1; hits.push('action button text'); }
      } catch {}
      if (/\/(go|out|link|r|ads|goto|o|site)\/|(^|\.)(short|safelink)[a-z0-9-]*\./i.test(`${location.pathname} ${location.host}`)) { score += 1; hits.push('url shape'); }
      if (
        doc.querySelector('meta[http-equiv="refresh"]') ||
        doc.querySelector('.loader, .spinner, .loading, .countdown, [class*="timer" i], [id*="timer" i]')
      ) {
        score += 1; hits.push('refresh/loader/timer element');
      }
      result = score >= 2;
      if (doc === document) TRACE.score = score;
    }
    if (doc === document) {
      _shortishCacheSig = shortishSignature(doc);
      _shortishCache = result;
      TRACE.detected = result;
      TRACE.detectionHits = hits;
    }
    return result;
  }

  // Hosts that own dedicated rules must clear the generic gate even when the
  // page is an SPA that has not rendered any structural indicator yet --
  // Linkvertise hydrates late and used to be dismissed as "not a shortlink".
  function knownShortener() {
    return (
      LINKVERTISE_HOST.test(location.host) ||
      LOOTLINK_HOST.test(location.host) ||
      LOOTLABS_HOST.test(location.host) ||
      BSTLAR_HOST.test(location.host) ||
      OUO_HOST.test(location.host) ||
      ADFOC_FAMILY.test(location.host) ||
      /(^|\.)boost\.ink$/.test(location.host) ||
      AYLINK_HOST.test(location.host) ||
      REKONISE_HOST.test(location.host) ||
      MBOOST_HOST.test(location.host) ||
      BCVC_HOST.test(location.host) ||
      TOKEN_HOST.test(location.host) ||
      ZAFREE_HOST.test(location.host) ||
      ADLINKFLY_HOSTS.test(location.host) ||
      SRNKY_HOST.test(location.host) ||
      EXTRA_SHORTENER_HOSTS.test(location.host) ||
      WP_CONTENT_LOCK_HOST.test(location.host) ||
      BYPASS_SERVICE_URL.test(location.href)
    );
  }

  function knownMediaHost() {
    return IMAGE_HOSTS.test(location.host) || FILE_HOSTS.test(location.host);
  }

  // Generic follow-up rules (manual captcha, single external link, bypass.city)
  // must also run on hosts that own dedicated rules -- e.g. ouo's Turnstile
  // phase shows no structural marker until the human check is solved.
  function genericGate() {
    return looksLikeShortlink() || knownShortener();
  }

  let _taskwallCache = null;
  let _taskwallCacheSig = null;

  function looksLikeTaskWall(doc = document) {
    // Serializing outerHTML costs O(whole document) even though only the
    // first 200k chars are tested; memoize on the same signature the
    // shortish cache uses (text length + element count).
    if (doc === document && _taskwallCache !== null) {
      if (shortishSignature(doc) === _taskwallCacheSig) return _taskwallCache;
      _taskwallCache = null;
    }
    const text = doc.body?.innerText || '';
    const result = TASK_WALL_HINTS.test(text) ||
      TASK_WALL_HINTS.test((doc.documentElement?.outerHTML || '').slice(0, 200000));
    if (doc === document) {
      _taskwallCacheSig = shortishSignature(doc);
      _taskwallCache = result;
    }
    return result;
  }

  function extractDestFromParams() {
    const params = new URLSearchParams(location.search);
    for (const name of DEST_PARAMS) {
      const values = params.getAll(name);
      for (const raw of values) {
        const decoded = decodeMaybe(raw);
        if (isPlausibleUrl(decoded)) return decoded;
      }
    }
    const hash = location.hash.replace(/^#\??/, '');
    if (hash.includes('=')) {
      const hashParams = new URLSearchParams(hash);
      for (const name of DEST_PARAMS) {
        const raw = hashParams.get(name);
        if (raw) {
          const decoded = decodeMaybe(raw);
          if (isPlausibleUrl(decoded)) return decoded;
        }
      }
    }
    const segments = location.pathname.split('/').filter(Boolean);
    for (const seg of segments.reverse()) {
      if (seg.length < 8) continue;
      const decoded = decodeMaybe(seg);
      if (isPlausibleUrl(decoded)) return decoded;
    }
    return null;
  }

  function findExternalExit() {
    // A site root (bare `/`, no query) never carries the destination of a
    // shortener  -  its lone external link is a footer/about/contact link.
    // Live evidence: spaste.com -> gmail.com, stfly.me -> wordpress.org.
    const barePath = location.pathname.replace(/\/+$/, '') === '';
    if (barePath && !location.search) return null;
    const here = location.host.toLowerCase();
    const isExternal = (raw) => {
      if (!isPlausibleUrl(raw)) return false;
      try {
        const u = new URL(raw);
        const hostname = u.hostname.toLowerCase();
        return u.host.toLowerCase() !== here &&
          !EXCLUDE_HOSTS.some((re) => re.test(hostname)) &&
          !isInfraHost(hostname);
      } catch {
        return false;
      }
    };
    const candidates = [];
    for (const a of document.querySelectorAll('a[href^="http"]')) {
      candidates.push(a.getAttribute('href'));
    }
    const inlineScripts = [...document.querySelectorAll('script:not([src])')]
      .map((s) => s.textContent)
      .join('\n');
    const assignmentPatterns = [
      /(?:window\.location(?:\.href)?|location(?:\.href)?)\s*=?\s*\(?\s*['"](https?:\/\/[^'"]+)['"]/gi,
      /location\.replace\(\s*['"](https?:\/\/[^'"]+)['"]/gi,
      /(?:url|link|destination|target|final_url|goto|next_url|continue_url)\s*[:=]\s*['"](https?:\/\/[^'"]+)['"]/gi,
    ];
    for (const pattern of assignmentPatterns) {
      for (const match of inlineScripts.matchAll(pattern)) candidates.push(match[1]);
    }
    const meta = document.querySelector('meta[http-equiv="refresh"]');
    if (meta) {
      const target = meta.getAttribute('content')?.match(/url=(.+)/i)?.[1];
      if (target) candidates.push(target.trim().replace(/^['"]|['"]$/g, ''));
    }
    for (const el of document.querySelectorAll('[data-url], [data-href], [data-link], [data-destination]')) {
      candidates.push(el.dataset.url || el.dataset.href || el.dataset.link || el.dataset.destination);
    }
    for (const input of document.querySelectorAll('input[type="hidden"]')) {
      if (/^https?:\/\//i.test(input.value)) candidates.push(input.value);
    }
    const external = [...new Set(candidates.filter(Boolean))].filter(isExternal);
    if (external.length === 1) {
      try {
        const u = new URL(external[0]);
        if (SOCIAL_HOST.test(u.host.toLowerCase())) {
          log('single-external-link: ignoring lone social/footer link', external[0]);
          return null;
        }
      } catch {}
      return external[0];
    }
    return null;
  }

  async function handleGoLinkForm() {
    const form = await waitFor(GO_LINK_FORM, 4000);
    if (!form) return false;
    log('go-link form found');
    const submitBtn = await waitFor(() => {
      const btn = form.querySelector('.get-link:not([disabled]):not(.disabled), button[type="submit"]:not([disabled]):not(.disabled), button.btn-primary:not([disabled]):not(.disabled), input[type="submit"]:not([disabled]):not(.disabled)') ||
        (BUTTON_TEXTS.test(form.innerText || '') ? form.querySelector('button:not([disabled]):not(.disabled), input[type="submit"]:not([disabled]):not(.disabled)') : null);
      return visible(btn) ? btn : null;
    }, 45000, 400);
    if (submitBtn) {
      fireClick(submitBtn);
      return true;
    }
    if (visible(form)) {
      log('submitting form directly');
      form.submit();
      return true;
    }
    return false;
  }

  function gmGetJson(url, timeout = 20000) {
    return new Promise((resolve) => {
      if (typeof GM_xmlhttpRequest !== 'function') return resolve(null);
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        timeout,
        onload: (res) => {
          try {
            resolve(JSON.parse(res.responseText));
          } catch {
            resolve(null);
          }
        },
        onerror: () => resolve(null),
        ontimeout: () => resolve(null),
      });
    });
  }

  function gmGetText(url) {
    return new Promise((resolve) => {
      if (typeof GM_xmlhttpRequest !== 'function') return resolve(null);
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        timeout: 20000,
        onload: (res) => resolve(typeof res.responseText === 'string' ? res.responseText : ''),
        onerror: () => resolve(null),
        ontimeout: () => resolve(null),
      });
    });
  }

  // --- External resolvers -------------------------------------------------
  // Resolution strategies that answer inline (no page delegation). Each
  // resolver returns {url, source} on success, null otherwise. A per-resolver
  // circuit breaker (persisted via GM storage so it survives the navigation
  // cascade) stops hammering an API that is down.
  const RESOLVER_TIMEOUT_MS = 5000;
  const RESOLVER_BREAKER_KEY = 'sl_resolver_breakers';
  const BREAKER_THRESHOLD = 10;
  const BREAKER_COOLDOWN_MS = 5 * 60 * 1000;
  const MAX_HOPS = 10;
  const BOOST_FACTOR = 15;
  const BOOST_MIN_DELAY = 400;
  const BOOST_MAX_DELAY = 90000;
  const BOOST_FLOOR_MS = 30;
  // Fast tier for pages without any captcha widget: countdowns are the only
  // thing standing between the user and the destination, so run them hot.
  const BOOST_FAST_FACTOR = 60;
  const BOOST_FAST_MIN_DELAY = 100;
  const BOOST_FAST_MAX_DELAY = 600000;
  const BOOST_FAST_FLOOR_MS = 10;
  const NET_CAPTURE_MAX_LENGTH = 500000;
  const SHADOW_DEEP_MAX_DEPTH = 10;
  const SHADOW_DEEP_MAX_ELEMENTS = 5000;

  function breakerState() {
    try {
      return GM_getValue(RESOLVER_BREAKER_KEY, {}) || {};
    } catch {
      return {};
    }
  }

  function resolverOpen(name) {
    const b = breakerState()[name];
    return Boolean(b && b.fails >= BREAKER_THRESHOLD && Date.now() - b.lastFail < BREAKER_COOLDOWN_MS);
  }

  function resolverRecordFailure(name) {
    try {
      const all = breakerState();
      const b = all[name] || { fails: 0, lastFail: 0 };
      b.fails += 1;
      b.lastFail = Date.now();
      all[name] = b;
      GM_setValue(RESOLVER_BREAKER_KEY, all);
    } catch {}
  }

  function resolverRecordSuccess(name) {
    try {
      const all = breakerState();
      if (all[name]) {
        delete all[name];
        GM_setValue(RESOLVER_BREAKER_KEY, all);
      }
    } catch {}
  }

  function nowMs() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  // --- resolver privacy + delegation loop guard -------------------------
  // URLs handed to third-party resolvers must not carry credentials or
  // single-use tokens from the query string into their logs.
  const SENSITIVE_PARAM =
    /^(token|key|api[_-]?key|auth|access[_-]?token|refresh[_-]?token|password|passwd|pwd|secret|signature|sig|email)$/i;

  function resolverSafeUrl(raw) {
    try {
      const u = new URL(raw);
      for (const k of [...u.searchParams.keys()]) {
        if (SENSITIVE_PARAM.test(k)) u.searchParams.delete(k);
      }
      return u.href;
    } catch {
      return String(raw || '');
    }
  }

  // Delegation (goto bypass.tools/adbypass) can bounce back to the original
  // shortener, which would delegate again forever: goto()'s hop history is
  // kept in sessionStorage, and that storage is per-origin, so the cycle
  // guard never sees the full loop across origins. This guard persists in
  // GM storage instead, keyed per cascade stage so the legitimate next hop
  // (bypass.tools -> adbypass) still happens exactly once.
  const DELEGATION_GUARD_KEY = 'sl_delegation_guard';
  const DELEGATION_WINDOW_MS = 10 * 60 * 1000;
  const delegationMemory = new Map();

  function delegationKey(raw, stage) {
    try {
      const u = new URL(raw);
      return stage + ':' + u.host + u.pathname;
    } catch {
      return stage + ':' + String(raw || '');
    }
  }

  function alreadyDelegated(raw, stage) {
    const key = delegationKey(raw, stage);
    const now = Date.now();
    const mem = delegationMemory.get(key);
    if (mem && now - mem < DELEGATION_WINDOW_MS) return true;
    try {
      const saved = GM_getValue(DELEGATION_GUARD_KEY, {}) || {};
      const ts = Number(saved[key] || 0);
      if (ts && now - ts < DELEGATION_WINDOW_MS) {
        delegationMemory.set(key, ts);
        return true;
      }
    } catch {}
    return false;
  }

  function recordDelegation(raw, stage) {
    const key = delegationKey(raw, stage);
    const now = Date.now();
    delegationMemory.set(key, now);
    try {
      const saved = GM_getValue(DELEGATION_GUARD_KEY, {}) || {};
      saved[key] = now;
      for (const k of Object.keys(saved)) {
        if (now - Number(saved[k] || 0) >= DELEGATION_WINDOW_MS) delete saved[k];
      }
      GM_setValue(DELEGATION_GUARD_KEY, saved);
    } catch {}
  }

  async function trwResolver(url) {
    const data = await gmGetJson(
      'https://trw.lat/api/bypass?origin=shortlink-skipper&url=' + encodeURIComponent(resolverSafeUrl(url)),
      RESOLVER_TIMEOUT_MS,
    );
    if (data?.success && typeof data.result === 'string' && /^https?:\/\//i.test(data.result)) {
      return { url: data.result, source: 'trw' };
    }
    return null;
  }

  const externalResolvers = [trwResolver];

  async function resolveExternal(url) {
    for (const resolver of externalResolvers) {
      const name = resolver.name.replace(/Resolver$/, '');
      if (resolverOpen(name)) {
        log(`resolver ${name}: circuit open, skipping`);
        continue;
      }
      const result = await resolver(url);
      if (result && result.skip) {
        log(`resolver ${name}: skipped - ${result.skip}`);
        continue;
      }
      if (result && validateDestination(result.url).valid) {
        resolverRecordSuccess(name);
        TRACE.candidates.push({ url: result.url, source: name, confidence: 0.9 });
        return result;
      }
      resolverRecordFailure(name);
      TRACE.refusals.push({ url: String(result?.url || url), rule: `resolver:${name}`, reason: 'no valid destination' });
    }
    return null;
  }

  async function handleExternalService() {
    if (!BYPASS_SERVICE_URL.test(location.href)) return false;
    log('hard site detected, trying direct bypass APIs');
    const resolved = await resolveExternal(location.href);
    if (resolved) {
      log(`direct destination from bypass API (${resolved.source})`);
      return goto(resolved.url);
    }
    if (alreadyDelegated(location.href, 'ext')) {
      log('already delegated this link -- loop guard, standing by');
      return false;
    }
    recordDelegation(location.href, 'ext');
    log('API unavailable, delegating to bypass.tools');
    return goto(`https://bypass.tools/bypass?url=${encodeURIComponent(resolverSafeUrl(location.href))}`);
  }

  // ARCH DEBT (not a bug): the external cascade spans delegated pages
  // (trw.lat -> bypass.tools -> adbypass.org), each level relying on main()
  // re-running there. If more delegation hosts appear, collapse this into a
  // single resolveExternal(url) tried inline before navigating.
  async function handleServiceLastResort() {
    if (!/^bypass\.tools$/.test(location.host) || !location.search.includes('url=')) return false;
    log('on bypass.tools, waiting for resolution before last resort');
    await sleep(5000);
    // If bypass.tools resolved and redirected, host or query changed; do not forward.
    if (!/^bypass\.tools$/.test(location.host) || !location.search.includes('url=')) {
      log('bypass.tools resolved, nothing to do');
      return false;
    }
    const inner = new URLSearchParams(location.search).get('url') || location.href;
    if (alreadyDelegated(inner, 'last')) {
      log('already fell back for this link -- loop guard, standing by');
      return false;
    }
    recordDelegation(inner, 'last');
    log('bypass.tools did not resolve, falling back to adbypass.org');
    const safeInner = `https://bypass.tools/bypass?url=${encodeURIComponent(resolverSafeUrl(inner))}`;
    return goto(`https://adbypass.org/bypass?bypass=${encodeURIComponent(safeInner)}`);
  }

  async function handleBypassCity() {
    const html = await gmGetText(`https://bypass.city/bypass?bypass=${encodeURIComponent(resolverSafeUrl(location.href))}`);
    if (!html) return false;
    const links = [...html.matchAll(/href="(https?:\/\/[^"]+)"/gi)].map((m) => m[1]);
    const dest = links.find((u) => isExternalDestination(u, (host) => /bypass\.city$/.test(host)));
    if (dest) {
      log('bypass.city returned destination');
      return goto(dest);
    }
    return false;
  }

  async function handleButtons(deadlineMs = 15000, maxClicks = 6) {
    log('watching for sequential action buttons');
    let clicks = 0;
    const deadline = Date.now() + deadlineMs;
    while (Date.now() < deadline && clicks < maxClicks) {
      const btn =
        findByText(BUTTON_TEXTS) ||
        findByText(/\b(continue|proceed|free\s+download|download\s+now|get\s+link)\b/i);
      if (btn && visible(btn)) {
        fireClick(btn);
        clicks += 1;
        log(`action button #${clicks}:`, (btn.innerText || '').trim().slice(0, 40));
        await sleep(2500);
      } else {
        await sleep(1500);
      }
    }
    return clicks > 0;
  }

  async function handleWpSafeLink() {
    const jsonInput = document.querySelector('input[name="newwpsafelink"], #wpsafelink-landing input');
    if (jsonInput?.value) {
      try {
        const parsed = JSON.parse(atob(jsonInput.value));
        if (parsed?.linkr) {
          log('WPSafeLink JSON variant detected');
          return goto(parsed.linkr);
        }
      } catch {}
    }
    const marker = document.querySelector('#wpsafegenerate, .wpsafelink-landing, #wpsafe-generate, .wpsafelink-button');
    if (!marker) return false;
    log('WPSafeLink template detected');
    const stepBtn = await waitFor(() => {
      const b = document.querySelector('.wpsafelink-button');
      return b && visible(b) && !/please wait/i.test(b.innerText || '') ? b : null;
    }, 20000, 500);
    if (stepBtn) fireClick(stepBtn);
    if (typeof PAGE.wpsafegenerate === 'function') {
      await waitFor(() => {
        const timer = document.querySelector('.base-timer')?.innerText?.trim() || '';
        return timer.includes('0:00') || timer === '';
      }, 30000, 500);
      try {
        PAGE.wpsafegenerate();
      } catch {}
    }
    const link = await waitFor('#wpsafegenerate > #wpsafe-link > a[href], #wpsafe-link a[href]', 20000);
    if (link?.href) {
      log('WPSafeLink destination:', link.href);
      return goto(link.href);
    }
    return Boolean(stepBtn);
  }

  function captchaSolved() {
    try {
      if (typeof PAGE.grecaptcha?.getResponse === 'function' && PAGE.grecaptcha.getResponse()) return true;
      if (typeof PAGE.hcaptcha?.getResponse === 'function' && PAGE.hcaptcha.getResponse()) return true;
      if (typeof PAGE.turnstile?.getResponse === 'function' && PAGE.turnstile.getResponse()) return true;
      const resp = document.querySelector(
        'input[name="cf-turnstile-response"], input[name="g-recaptcha-response"], textarea[name="g-recaptcha-response"], input[name="h-captcha-response"], textarea[name="h-captcha-response"]',
      );
      if (resp?.value && resp.value.trim()) return true;
    } catch {}
    return false;
  }

  function captchaPresent() {
    return Boolean(
      typeof PAGE.grecaptcha !== 'undefined' ||
      typeof PAGE.hcaptcha !== 'undefined' ||
      typeof PAGE.turnstile !== 'undefined' ||
      document.querySelector("iframe[src*='recaptcha'], iframe[src^='https://newassets.hcaptcha.com'], .cf-turnstile, iframe[src*='turnstile'], input[name='cf-turnstile-response']"),
    );
  }

  function interstitialChallenging() {
    if (document.getElementById('cf-challenge-running')) return true;
    if (document.getElementById('challenge-running')) return true;
    const cls = ((document.documentElement?.className || '') + ' ' + (document.body?.className || '')).toLowerCase();
    if (/(^| )(cf-challenge-running|challenge-running|cf-challenge)( |$)/.test(cls)) return true;
    if (/just a moment|verifying you are human|verify you are human|attention required|checking your browser/i.test(document.title)) return true;
    if (document.querySelector('iframe[src*="challenges.cloudflare.com"]')) return true;
    if (document.querySelector('script[src*="challenge-platform"], script[src*="cf-assets"]')) return true;
    return false;
  }

  function turnstilePresent() {
    // Turnstile widget (tpi.li and friends): its challenge is timing-sensitive,
    // so never let prepareBoost's timer speed-up run underneath it.
    // Markup varies by Cloudflare release: class, id, hidden response input,
    // widget iframe, platform script, or the page global.
    if (document.querySelector('.cf-turnstile')) return true;
    if (document.querySelector('#cf-turnstile')) return true;
    if (document.querySelector('input[name="cf-turnstile-response"], input[name*="turnstile"]')) return true;
    if (document.querySelector('iframe[src*="turnstile"], iframe[src*="challenge-platform"]')) return true;
    if (document.querySelector('script[src*="turnstile"], script[src*="challenge-platform"]')) return true;
    if (typeof PAGE.turnstile !== 'undefined') return true;
    return false;
  }

  function cloudflareChallenging() {
    if (captchaSolved()) return false;
    return interstitialChallenging() || turnstilePresent();
  }

  // Two-tier Cloudflare stand-by:
  //   - interstitial ("Just a moment...", cf-challenge-running) => full stand-by:
  //     rules stop, goto() refuses, every environment hook is uninstalled.
  //   - Turnstile widget on a live page => "quiet": the hooks that interfere with
  //     the widget (timer boost, focus lock, popup block, net capture) are
  //     silenced, but rules already running (captcha-manual) keep working.
  function standbyState() {
    return { standby: cfStandby, quiet: cfQuiet };
  }

  function enterChallengeStandby(reason) {
    if (cfStandby) return;
    cfStandby = true;
    quietEnvironmentHooks();
    log('Cloudflare challenge detected -- standing by, not interfering', reason ? `(${reason})` : '');
  }

  function quietEnvironmentHooks() {
    if (cfQuiet) return;
    cfQuiet = true;
    disableBoost();
    disablePopups();
    disableFocusLock();
    disableNetCapture();
    log('environment hooks silenced (cloudflare widget present)');
  }

  // One evaluation step of the stand-by logic: full stand-by on the
  // interstitial, quiet-mode on a Turnstile widget. Returns true when the
  // script must stop touching the page entirely.
  function syncChallengeState() {
    if (cfStandby) return true;
    if (interstitialChallenging()) {
      enterChallengeStandby('detected after load');
      return true;
    }
    if (cloudflareChallenging()) quietEnvironmentHooks();
    return false;
  }

  // Polls the DOM for a challenge that shows up after main() already decided to
  // activate: MutationObserver for injected markup plus a few one-shot timers
  // for late-loading widget scripts. Unref'd so tests exit promptly.
  // Also recovers from the load-time stand-by below: if the challenge markers
  // disappear without any navigation, the page reloads once (session-guarded)
  // so main() runs fresh on the real page instead of staying dead.
  function watchForChallenge() {
    if (PAGE.__slCfWatch) return;
    PAGE.__slCfWatch = true;
    let mo = null;
    const check = () => {
      if (syncChallengeState()) {
        if (!interstitialChallenging() && (!turnstilePresent() || captchaSolved())) {
          try {
            if (!sessionStorage.getItem('sl_cf_reloaded')) {
              sessionStorage.setItem('sl_cf_reloaded', '1');
              log('challenge cleared in place, reloading to resume');
              location.reload();
            }
          } catch {}
          try {
            mo.disconnect();
          } catch {}
          return true;
        }
        // Challenge still present: stay out of its way but keep watching in
        // case it clears later (the one-shot timers below bound the cost).
        return false;
      }
      // A non-Cloudflare captcha injected late would run under the (possibly
      // aggressive) boost and break -- drop timers back to real time. Other
      // hooks stay; only the speed-up disturbs widget telemetry.
      if (boostEnabled && captchaPresent()) {
        disableBoost();
        log('late captcha detected -- boost off');
      }
      return false;
    };
    try {
      mo = new MutationObserver(() => check());
      mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'value'] });
    } catch {}
    for (const ms of [300, 1000, 3000, 8000, 20000, 60000]) {
      const t = setTimeout(() => {
        try {
          check();
        } catch {}
      }, ms);
      try {
        if (t && typeof t.unref === 'function') t.unref();
      } catch {}
    }
  }

  async function handleManualCaptcha() {
    if (!captchaPresent()) return false;
    log('captcha present, waiting for manual solve...');
    const findActionable = () =>
      findByText(/\b(continue|proceed|get\s+link|free\s+download)\b/i) ||
      document.querySelector('.get-link:not([disabled]):not(.disabled), button[type="submit"]:not([disabled]):not(.disabled), input[type="submit"]:not([disabled]):not(.disabled)');
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      const ready = findActionable();
      if (ready && visible(ready)) {
        log('button already unlocked, clicking without waiting');
        fireClick(ready);
        return true;
      }
      if (captchaSolved()) {
        log('captcha solved by user, submitting');
        await sleep(800);
        const btn =
          findByText(/^(continue|verify|confirm|proceed|submit|get link)$/i) ||
          document.querySelector('.get-link:not([disabled]):not(.disabled), button[type="submit"]:not([disabled]):not(.disabled), input[type="submit"]:not([disabled]):not(.disabled)');
        if (btn && visible(btn)) {
          fireClick(btn);
          return true;
        }
        const form = document.querySelector('form');
        if (form && visible(form)) {
          form.submit();
          return true;
        }
        break;
      }
      await sleep(1000);
    }
    return false;
  }

  function hiddenFields(scope) {
    const data = {};
    for (const input of scope.querySelectorAll('input[type="hidden"]')) {
      if (input.name) data[input.name] = input.value;
    }
    return data;
  }

  async function postForm(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: new URLSearchParams(body),
    });
    return res.json().catch(() => null);
  }

  async function handleAdLinkFly() {
    const field = await waitFor(() => {
      const el = document.querySelector('input[name="ad_form_data"]');
      return el?.value ? el : null;
    }, 2500);
    if (!field) return false;
    log('AdLinkFly template detected');
    const form = field.closest?.('form') || field.parentElement || document;

    // Server enforces the real countdown (urlike.net counter_value=5s):
    // early POST -> {"status":"error","message":"Bad Request"} surfaced as
    // alert("Bad Request") that blocks the page behind a modal (screenshot).
    // Wait out the countdown before the first POST and suppress that alert.
    let origAlert = null;
    try {
      origAlert = PAGE.alert;
      PAGE.alert = function () {};
    } catch {}
    let initialWaitMs = 6000;
    try {
      const m = document.body?.innerText?.match(/(\d+)\s*seconds?/i);
      const n = m ? parseInt(m[1], 10) : NaN;
      if (n > 0 && n <= 30) initialWaitMs = n * 1000 + 800;
      const gv = PAGE.counter_value ?? PAGE.countdown ?? null;
      if (typeof gv === 'number' && gv > 0 && gv <= 30) initialWaitMs = Math.max(initialWaitMs, gv * 1000 + 500);
    } catch {}
    await sleep(initialWaitMs);

    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      const json = await postForm('/links/go', hiddenFields(form)).catch(() => null);
      if (json?.url) {
        log('AdLinkFly: destination obtained');
        try { if (origAlert) PAGE.alert = origAlert; } catch {}
        return goto(json.url);
      }

      const invisible = document.querySelector('#invisibleCaptchaShortlink');
      if (invisible && !invisible.disabled) fireClick(invisible);

      const ready = document.querySelector('a.get-link:not(.disabled)[href]');
      if (ready?.href && isPlausibleUrl(ready.href) && !sameAsCurrent(ready.href)) {
        log('AdLinkFly: button unlocked by countdown');
        try { if (origAlert) PAGE.alert = origAlert; } catch {}
        return goto(ready.href);
      }
      await sleep(5000);
    }
    try { if (origAlert) PAGE.alert = origAlert; } catch {}
    log('AdLinkFly: no destination after retries');
    return false;
  }

  async function handleInvisibleCaptcha() {
    const btn = await waitFor('#invisibleCaptchaShortlink', 2500);
    if (!btn) return false;
    log('AdLinkFly invisible captcha detected');
    return clickWhen(() => (!btn.disabled ? btn : null), 20000);
  }

  function submitFormLoop(form, attempts = 30) {
    return new Promise((resolve) => {
      let done = 0;
      const timer = setInterval(() => {
        done += 1;
        if (!document.contains(form) || done >= attempts) {
          clearInterval(timer);
          resolve(!document.contains(form));
          return;
        }
        try {
          form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          try {
            form.requestSubmit();
          } catch {}
        } catch {}
      }, 1000);
    });
  }

  async function handleOuo() {
    if (!OUO_HOST.test(location.host)) return false;
    if (location.hostname.endsWith('ouo.today')) {
      return typeof PAGE.nextUrl === 'string' ? goto(PAGE.nextUrl) : false;
    }
    const formId = location.pathname.startsWith('/go') ? '#form-go' : '#form-captcha';
    let form = await waitFor(formId, 8000);
    if (!form && captchaPresent()) {
      // New ouo flow: an interactive Turnstile gate precedes the form. Tell
      // the user, then keep waiting -- captcha-manual auto-submits on solve.
      log('human check first -- solve it and the bypass continues automatically');
      form = await waitFor(formId, 60000);
    }
    if (!form) return false;
    log('ouo.io detected, submitting in a loop:', formId);
    return submitFormLoop(form);
  }

  async function handleAdFoc() {
    if (!ADFOC_FAMILY.test(location.host)) return false;
    const fromGlobal = typeof PAGE.click_url === 'string' ? PAGE.click_url : null;
    if (fromGlobal) return goto(fromGlobal);
    return waitFor(() => document.getElementById('y')?.value, 15000, 400).then((url) =>
      url ? goto(url) : false,
    );
  }

  async function handleCloseInterstitial() {
    if (!CLOSE_INTERSTITIAL_HOST.test(location.host)) return false;
    log('interstitial-only page detected, closing tab');
    PAGE.close();
    return true;
  }

  async function handleRekonise() {
    if (!REKONISE_HOST.test(location.host)) return false;
    log('rekonise detected, querying unlock API');
    try {
      const res = await fetch(`https://api.rekonise.com/social-unlocks${location.pathname}/unlock`, {
        headers: { accept: 'application/json, text/plain, */*' },
      });
      const data = await res.json();
      const dest = data?.link;
      if (typeof dest === 'string' && validateDestination(dest).valid && !/\.(png|jpe?g|gif|svg|webp|ico)(\?|$)/i.test(dest)) {
        return goto(dest);
      }
      return false;
    } catch (error) {
      log('rekonise error:', error.message);
      return false;
    }
  }

  async function handleMboost() {
    if (!MBOOST_HOST.test(location.host)) return false;
    log('mboost detected, extracting targeturl from page source');
    const match = (document.documentElement?.outerHTML || '').match(/"targeturl\\":\\"(https?:\/\/[^\\"]+)/);
    return match ? goto(match[1]) : false;
  }

  function xorDecode(encoded, keyLength = 5) {
    try {
      let b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const raw = atob(b64);
      const key = raw.slice(0, keyLength);
      const data = raw.slice(keyLength);
      let out = '';
      for (let i = 0; i < data.length; i++) {
        out += String.fromCharCode(data.charCodeAt(i) ^ key.charCodeAt(i % key.length));
      }
      return out || null;
    } catch {
      return null;
    }
  }

  let lootlabsResolved = false;
  let lootlabsApiTried = false;

  function installLootlabsWsHook() {
    if (PAGE.__slLootHooked) return;
    PAGE.__slLootHooked = true;
    const OriginalWebSocket = PAGE.WebSocket;
    function HookedWebSocket(url, protocols) {
      const ws = protocols ? new OriginalWebSocket(url, protocols) : new OriginalWebSocket(url);
      ws.addEventListener('message', (event) => {
        if (lootlabsResolved) return;
        if (typeof event.data !== 'string' || !event.data.startsWith('r:')) return;
        const payload = event.data.slice(2).trim();
        const decoded = xorDecode(payload);
        if (decoded && isPlausibleUrl(decoded.trim())) {
          lootlabsResolved = true;
          log('lootlabs destination intercepted (local decode)');
          goto(decoded.trim());
          return;
        }
        // Safe API fallback: ask trw.lat to decrypt the payload. Only the
        // resolved destination string is used (validated by isPlausibleUrl);
        // no remote code is ever executed.
        if (!lootlabsApiTried) {
          lootlabsApiTried = true;
          resolveLootlabsViaApi(payload);
        }
      });
      return ws;
    }
    Object.assign(HookedWebSocket, OriginalWebSocket);
    HookedWebSocket.prototype = OriginalWebSocket.prototype;
    PAGE.WebSocket = HookedWebSocket;
    const restore = setTimeout(() => {
      if (PAGE.WebSocket === HookedWebSocket) {
        PAGE.WebSocket = OriginalWebSocket;
        PAGE.__slLootHooked = false;
      }
    }, 300000);
    try {
      if (restore && typeof restore.unref === 'function') restore.unref();
    } catch {}
    log('lootlabs detected, WebSocket hooked');
  }

  async function resolveLootlabsViaApi(payload) {
    try {
      const data = await gmGetJson(
        'https://trw.lat/api/clientSides/lootlabs?payl=' +
          encodeURIComponent(payload) +
          '&pal=' +
          encodeURIComponent(resolverSafeUrl(location.href)),
      );
      if (data && typeof data.pyl === 'string' && isPlausibleUrl(data.pyl)) {
        lootlabsResolved = true;
        log('lootlabs destination resolved via API');
        goto(data.pyl);
      }
    } catch {
      /* local decode already attempted; nothing else to do */
    }
  }

  async function handleLootlabs() {
    if (!LOOTLABS_HOST.test(location.host)) return false;
    // Bounded: a failed local decode must not hold the external-service fallback for minutes.
    await waitFor(() => document.querySelector('.ind-idle'), 15000, 500);
    const tasks = [...document.querySelectorAll('.ind-idle')]
      .map((el) => el.parentElement)
      .filter(Boolean);
    for (const [index, task] of tasks.entries()) {
      setTimeout(() => fireClick(task), index * 2000);
    }
    await waitFor(() => (lootlabsResolved ? true : null), 45000, 500);
    return lootlabsResolved;
  }

  async function handleAylink() {
    if (!AYLINK_HOST.test(location.host)) return false;
    const csrf = PAGE.app?.csrf;
    if (!csrf || typeof PAGE._a === 'undefined') return false;
    try {
      const tk = await postForm('/get/tk', { _a: PAGE._a, _t: PAGE._t, _d: PAGE._d });
      if (!tk?.th) return false;
      const alias = decodeURIComponent(location.pathname.replace(/^\/+/, '')).split('/')[0];
      const json = await postForm('/links/go2', { alias, csrf, tkn: tk.th });
      return json?.url ? goto(json.url) : false;
    } catch (error) {
      log('aylink-family error:', error.message);
      return false;
    }
  }

  async function handleBcVc() {
    if (!BCVC_HOST.test(location.host)) return false;
    if (/^\/(panel|member|auth|admin|api|static)\//.test(location.pathname) || /^\/?$/.test(location.pathname)) {
      return false;
    }
    const g = (key) => PAGE[key];
    const hasGlobals = [g('tZ'), g('cW'), g('cH'), g('tkn'), g('sW'), g('sH'), g('xyz')].every((v) => typeof v !== 'undefined');
    if (!hasGlobals && !document.querySelector('.bcvcCountDown, input#recaptchaToken, #getLink')) return false;
    log('bc.vc detectado');
    const token = document.querySelector('#recaptchaToken')?.value || '';
    if (hasGlobals) {
      postForm(`/ln.php?wds=${encodeURIComponent(String(g('xyz')))}`, {
        xdf: JSON.stringify({
          afg: g('tZ'),
          bfg: g('cW'),
          cfg: g('cH'),
          jki: g('tkn'),
          dfg: g('sW'),
          efg: g('sH'),
          rt: token,
        }),
        ojk: 'jfhg',
      })
        .then((json) => {
          const url = json?.message?.url ?? json?.message;
          if (typeof url === 'string') goto(url);
        })
        .catch((error) => log('bcvc API error:', error.message));
    }
    const clicked = await clickWhen(() => {
      const btn = document.getElementById('getLink');
      return btn && !btn.disabled ? btn : null;
    }, 90000);
    return Boolean(clicked);
  }

  // --- Ports from adsbypasser (BSD-3-Clause) --------------------------------
  // Small per-host handlers. Fixed upstream waits become bounded waitFor() so
  // the rule acts as soon as the control appears instead of sleeping blindly.

  async function clickSelectorWhen(selector, timeout = 5000) {
    const el = await waitFor(selector, timeout);
    if (!el) return false;
    fireClick(el);
    return true;
  }

  async function openSelectorHref(selector, timeout = 10000) {
    const el = await waitFor(selector, timeout);
    const href = el?.href || (typeof el?.getAttribute === 'function' ? el.getAttribute('href') : null);
    return href ? goto(href) : false;
  }

  function hostClickHandler(hostRe, selector, timeout = 9000, useVisibility = false) {
    return async function () {
      if (!hostRe.test(location.host)) return false;
      return useVisibility ? clickWhen(selector, timeout) : clickSelectorWhen(selector, timeout);
    };
  }

  function hostOpenHandler(hostRe, selector, timeout = 10000) {
    return async function () {
      if (!hostRe.test(location.host)) return false;
      return openSelectorHref(selector, timeout);
    };
  }

  function hostStageHandler(hostRe, steps) {
    return async function () {
      if (!hostRe.test(location.host)) return false;
      let acted = false;
      for (const rawStep of steps) {
        const step = typeof rawStep === 'string' ? { sel: rawStep } : rawStep;
        const timeout = step.timeout ?? 9000;
        const ok = step.open
          ? await openSelectorHref(step.sel, timeout)
          : await clickSelectorWhen(step.sel, timeout);
        if (ok) acted = true;
      }
      return acted;
    };
  }

  const GOO_ST_HOST = /(^|\.)(goo\.st|swzz\.xyz)$/;
  const handleGooSt = hostClickHandler(GOO_ST_HOST, '.btn-primary', 5000);
  const handle1ink = hostOpenHandler(/(^|\.)1ink\.cc$/, '#countingbtn');
  const handleCpmlink = hostOpenHandler(/(^|\.)cpmlink\.net$/, '#btn-main');
  const handleThinfi = hostOpenHandler(/(^|\.)thinfi\.com$/, 'div p a');

  async function handleKimochi() {
    if (!/(^|\.)kimochi\.info$/.test(location.host) || !location.pathname.startsWith('/inter')) return false;
    return openSelectorHref('a#next');
  }

  const handleA2zapk = hostOpenHandler(/(^|\.)a2zapk\.(io|dev)$/, '#dlbtn li a');
  const handleBlogmado = hostClickHandler(/(^|\.)blogmado\.com$/, '.btn', 5000);
  const handleMangalist = hostClickHandler(/(^|\.)mangalist\.org$/, '.btn-primary.url.text-center', 5000);
  const handleLinegee = hostClickHandler(/(^|\.)linegee\.net$/, '.btn-xs', 5000);
  const handleImagetwistNetlify = hostOpenHandler(/^imagetwist\.netlify\.app$/, 'center h2 p a, .btn-dark');

  const IMAGETWIST_HOST =
    /(^|\.)(imagetwist\.com|imagehaha\.com|imagenpic\.com|imageshimage\.com|imagexport\.com|croea\.com)$/;
  async function handleImagetwistFamily() {
    if (!IMAGETWIST_HOST.test(location.host)) return false;
    const img = await waitFor('img.pic', 10000, 500);
    const src = img?.src;
    if (src && isPlausibleUrl(src) && !sameAsCurrent(src)) {
      return goto(src);
    }
    return false;
  }

  async function handleFastpic() {
    if (!/(^|\.)fastpic\.org$/.test(location.host)) return false;
    if (!/^\/(view|fullview)\//.test(location.pathname)) return false;
    const links = [...document.querySelectorAll('a[href]')];
    const byText = (re) => links.find((a) => re.test((a.textContent || '').trim()));
    let url = byText(/continue to image|click to continue to image|\u043f\u0435\u0440\u0435\u0439\u0442\u0438 \u043a \u0438\u0437\u043e\u0431\u0440\u0430\u0436\u0435\u043d\u0438\u044e/i)
      ?.href;
    if (!url) url = links.find((a) => /fullview/i.test(a.href))?.href;
    if (!url) {
      const scripts = [...document.querySelectorAll('script:not([src])')].map((s) => s.textContent).join('\n');
      const m = scripts.match(/pp0src\s*=\s*"([^"]+)"/);
      if (m) url = m[1];
    }
    if (!url) url = document.querySelector('#imglink, #imga')?.href;
    return url ? goto(url) : false;
  }

  async function handleImgtraffic() {
    if (!/(^|\.)imgtraffic\.com$/.test(location.host)) return false;
    const m = location.pathname.match(/^\/([ainz])-1\/(.+)\.jpeg\.html$/);
    if (!m) return false;
    return goto(`${location.origin}/${m[2]}.jpeg`);
  }

  const IMGAIR_HOST =
    /(^|\.)(cloudgallery\.net|imgair\.net|imgblaze\.net|imgfira\.cc|imgfrost\.net|imgouhmde\.sbs|imgouskel\.sbs|pixsera\.net)$/;
  async function handleImgair() {
    if (!IMGAIR_HOST.test(location.host)) return false;
    const scripts = [...document.querySelectorAll('script:not([src])')].map((s) => s.textContent).join('\n');
    const m = scripts.match(/imgbg\.src\s*=\s*"([^"]+)";/);
    const src = m?.[1];
    if (src && isPlausibleUrl(src) && !sameAsCurrent(src)) {
      return goto(src);
    }
    return false;
  }

  const handleUrlgalleries = hostClickHandler(/(^|\.)urlgalleries\.net$/, '#overlay.butstyle', 5000);

  async function handleHenTay() {
    if (!/(^|\.)hen-tay\.net$/.test(location.host) || !location.pathname.startsWith('/go/')) return false;
    return openSelectorHref('#download_url div a');
  }

  const WPSAFE_ANCHOR_HOST = /(^|\.)otomi-games\.com$|^www\.ryuugames\.com$/;
  async function handleWpsafeAnchor() {
    if (!WPSAFE_ANCHOR_HOST.test(location.host)) return false;
    if (!location.pathname.startsWith('/go/') && !location.search.startsWith('?eroge=')) return false;
    return openSelectorHref('#wpsafe-link a');
  }

  const handleTribuntekno = hostStageHandler(/(^|\.)tribuntekno\.com$/, [
    { sel: '#lite-human-verif-button', timeout: 5000 },
    { sel: '#lite-start-sora-button', timeout: 5000 },
  ]);
  const handleCuttty = hostClickHandler(/(^|\.)(cuttty\.com|cuty\.io)$/, '#submit-button', 9000);

  // Pahe-family flow observed on andradeatdev/auto-continue-shortlinks
  // (GPL-3.0, behavior reference only - no code copied).
  const SRNKY_HOST = /(^|\.)(srnky\.com|clksz\.com)$/;
  const EXE_URLS_HOST = /(^|\.)(exe\.io|exe-urls\.com|exnion\.com)$/;
  const SL_PRIMARY_HOST = /(^|\.)(textfrog\.com|eduify\.app|gamescrate\.app)$/;
  const SAFEFILEKU_HOST = /(^|\.)safefileku\.com$/;

  async function handleSrnky() {
    if (!SRNKY_HOST.test(location.host)) return false;
    if (/^\/r\/[^/]+\/.+$/.test(location.pathname)) {
      return clickWhen(
        'button.btn-primary:not([disabled]):not(.disabled), button.btn-success:not([disabled]):not(.disabled), a.btn-primary[href]:not(.disabled), a.btn-success[href]:not(.disabled)',
        15000,
      );
    }
    // Post-captcha stage: the /links/go payload yields the real destination.
    if (document.querySelector('input[name="ad_form_data"]')) return handleAdLinkFly();
    // Landing page: the Continue button rejects synthetic clicks, so submit
    // the form directly once the user has solved Turnstile.
    const form = document.querySelector('#link-view form');
    if (!form) return false;
    const token = form.querySelector?.('input[name="cf-turnstile-response"], input[name="g-recaptcha-response"]')?.value;
    const unlocked = form.querySelector?.('button[type="submit"]:not([disabled]), input[type="submit"]:not([disabled])');
    if (!token && !unlocked) return false;
    log('srnky: captcha solved, submitting landing form');
    try {
      if (typeof form.requestSubmit === 'function') form.requestSubmit();
      else form.submit();
    } catch {
      form.submit();
    }
    return true;
  }

  async function handleExeUrls() {
    if (!EXE_URLS_HOST.test(location.host)) return false;
    for (let step = 0; step < 3; step++) {
      if (!(await clickWhen('#submit-button:not([disabled])', 12000))) return step > 0;
      await sleep(500);
    }
    return true;
  }

  async function handleSlPrimary() {
    if (!SL_PRIMARY_HOST.test(location.host)) return false;
    if (await clickWhen('#sl-primary:not([disabled])', 15000)) return true;
    return clickWhen('.get-link:not(.disabled)', 8000);
  }

  const handleSafefileku = hostClickHandler(SAFEFILEKU_HOST, 'button[type="submit"]:not([disabled])', 20000, true);
  const handleFir3 = hostClickHandler(/(^|\.)fir3\.net$/, '.btn.btn-success.btn-lg.get-link', 12000);
  const handleGplinks = hostClickHandler(/(^|\.)gplinks\.(co|com)$/, '.get-link', 8000);

  const ICUTLINK_HOST = /(^|\.)(icutlink\.com|zegtrends\.com)$/;
  async function handleIcutlink() {
    if (!ICUTLINK_HOST.test(location.host)) return false;
    if (/zegtrends\.com$/.test(location.host)) {
      return clickSelectorWhen('div > button.bsub', 12000);
    }
    return openSelectorHref('.btn-success.btn-lg.get-link', 15000);
  }

  const handleTurkdown = hostOpenHandler(/^link\.turkdown\.com$/, '.btn-success.btn-lg.get-link', 15000);

  async function handleTutwuri() {
    if (!/(^|\.)tutwuri\.id$/.test(location.host)) return false;
    const first = await waitFor('#btn-1', 5000);
    if (!first) return false;
    fireClick(first);
    const second = await waitFor('#btn-2', 12000);
    if (!second) return true;
    fireClick(second);
    const third = document.querySelector('#btn-3');
    if (third) fireClick(third);
    return true;
  }

  const EXEO_HOST = /(^|\.)(exeo\.app|exeygo\.com)$/;
  async function handleExeoApp() {
    if (!EXEO_HOST.test(location.host)) return false;
    const first = await waitFor('.link-button.button', 8000);
    if (!first) return false;
    fireClick(first);
    const second = await waitFor('.link-button', 8000);
    if (!second) return true;
    fireClick(second);
    const third = await waitFor('.button.link-button', 10000);
    if (!third) return true;
    fireClick(third);
    return true;
  }

  async function handleLnk2() {
    if (!/(^|\.)lnk2\.cc$/.test(location.host) || !location.pathname.startsWith('/go/')) return false;
    try {
      document.querySelectorAll('iframe, .popupOverlay').forEach((el) => el.remove());
    } catch {}
    return clickSelectorWhen('#getLink', 18000);
  }

  async function handleSpaste() {
    // NOTE: spaste.com stays OUT of EXTRA_SHORTENER_HOSTS on purpose -- the
    // pastebin home caused live false positives. This rule only fires on the
    // shortener path /site/, which the url-shape detector also recognizes.
    if (!/^www\.spaste\.com$/.test(location.host) || !location.pathname.startsWith('/site/')) return false;
    return clickSelectorWhen('#template-contactform-submit', 15000);
  }

  async function handleF95zone() {
    if (!/(^|\.)f95zone\.to$/.test(location.host) || !location.pathname.startsWith('/masked/')) return false;
    const link = await waitFor('.host_link', 30000, 500);
    if (!link) return false;
    fireClick(link);
    return true;
  }

  const handleRlu = hostOpenHandler(/^preview\.rlu\.ru$/, '#content > .long_url > a');

  async function handleAdshnk() {
    if (!/(^|\.)(adshnk\.com|ashnk\.com|shrink-service\.it)$/.test(location.host)) return false;
    const btn = await waitFor('button[class="ui right labeled icon button primary huge fluid"]', 16000);
    if (!btn) return false;
    fireClick(btn);
    const fin = await waitFor('a[id="final_redirect"]', 18000);
    const href = fin?.href;
    return href ? goto(href) : true;
  }

  async function handleSimpcity() {
    if (!/(^|\.)simpcity\.cr$/.test(location.host)) return false;
    if (!/^\/redirect\/?$/.test(location.pathname)) return false;
    const dest = extractDestFromParams();
    return isPlausibleUrl(dest) ? goto(dest) : false;
  }

  async function handleSimilarsites() {
    if (!/(^|\.)similarsites\.com$/.test(location.host)) return false;
    const m = location.pathname.match(/^\/goto\/([^?]+)/);
    if (!m) return false;
    let dest = m[1];
    try {
      dest = decodeURIComponent(dest);
    } catch {}
    if (!/^https?:\/\//i.test(dest)) dest = `https://${dest}`;
    return goto(dest);
  }

  async function handleLolinez() {
    if (!/^www\.lolinez\.com$/.test(location.host)) return false;
    const raw = location.search.replace(/^\?/, '');
    if (!raw) return false;
    return goto(raw);
  }

  async function handleUrlcash() {
    if (!/(^|\.)urlcash\.com$/.test(location.host)) return false;
    const fromGlobal = await readGlobal('linkDestUrl', (v) => typeof v === 'string' && isPlausibleUrl(v));
    if (fromGlobal) return goto(fromGlobal);
    const html = document.body?.innerHTML || '';
    const m = html.match(/linkDestUrl\s*=\s*['"](https?:\/\/[^'"]+)['"]/);
    return m ? goto(m[1]) : false;
  }

  async function handleGoLinkify() {
    if (!/^go\.linkify\.ru$/.test(location.host)) return false;
    const scripts = [...document.querySelectorAll('script:not([src])')].map((s) => s.textContent).join('\n');
    const m = scripts.match(/https:\/\/go\.linkify\.ru\/get\/[^"'\s]+/);
    return m ? goto(m[0]) : false;
  }

  function queryShadowDeep(selector, root = document, depth = 0, state = { count: 0 }) {
    if (depth > SHADOW_DEEP_MAX_DEPTH || state.count > SHADOW_DEEP_MAX_ELEMENTS) return null;
    try {
      const direct = root.querySelector(selector);
      if (direct) return direct;
    } catch {}
    try {
      const els = root.querySelectorAll('*');
      for (const el of els) {
        state.count += 1;
        if (state.count > SHADOW_DEEP_MAX_ELEMENTS) return null;
        if (el.shadowRoot) {
          const found = queryShadowDeep(selector, el.shadowRoot, depth + 1, state);
          if (found) return found;
        }
      }
    } catch {}
    return null;
  }

  async function handleNetworkLoop() {
    if (!/(^|\.)network-loop\.com$/.test(location.host)) return false;
    if (!new URLSearchParams(location.search).get('u')) return false;
    await waitFor(() => queryShadowDeep('a#pb_2'), 15000, 500);
    const btn = queryShadowDeep('a#pb_2');
    const href = btn?.href;
    return href ? goto(href) : false;
  }

  async function handleGetClick2() {
    if (!/^get-click2\.blogspot\.com$/.test(location.host)) return false;
    const btn = await waitFor('button#gotolink', 15000);
    if (!btn) return false;
    try {
      btn.removeAttribute('disabled');
      btn.disabled = false;
    } catch {}
    fireClick(btn);
    return true;
  }


  // Ports from adsbypasser (BSD-3-Clause): forumdinheiro family walks the
  // tRPC stage chain server-side (the server does not check the countdown),
  // same logic as src/sites/link/forumdinheiro.com.js.
  const FORUMDINHEIRO_HOST = /(^|\.)(forumdinheiro|guis2|tarviral|umconto)\.com$/;
  const AII_SH_HOST = /(^|\.)aii\.sh$/;
  const APKADMIN_HOST = /(^|\.)apkadmin\.com$/;
  const AVNSGAMES_HOST = /(^|\.)avnsgames\.com$/;
  const BITLY_HOST = /(^|\.)bit\.ly$/;
  const BLOG_ADLINK_CLICK_HOST = /(^|\.)blog\.adlink\.click$/;
  const DATANODES_HOST = /(^|\.)datanodes\.to$/;
  const EN_MRPROBLOGGER_HOST = /(^|\.)en\.mrproblogger\.com$/;
  const FILEKEEPER_HOST = /(^|\.)filekeeper\.net$/;
  const FUCKINGFAST_HOST = /(^|\.)fuckingfast\.co$/;
  const HORRORPAY_HOST = /(^|\.)horrorpay\.online$/;
  const FILE_UPLOAD_ORG_HOST = /(^|\.)www\.file-upload\.org$/;
  const UPFILESGO_HOST = /(^|\.)upfilesgo\.com$/;
  const GEEKGROVE_HOST = /(^|\.)geekgrove\.net$/;
  const DEVUPLOADS_HOST = /(^|\.)((djxmaza\.in)|(smartfeecalculator\.com)|(gujjukhabar\.in)|(pdfhindibook\.com))$/;
  const PNDK_HOST = /(^|\.)((invest\.datapendidikan\.com)|(crm\.urlwebsite\.com)|(go\.fakta\.id))$/;
  const UP4EVER_HOST = /(^|\.)www\.up-4ever\.net$/;
  const INTERCELESTIAL_HOST = /(^|\.)intercelestial\.com$/;
  const PAHE_PLUS_HOST = /(^|\.)pahe\.plus$/;
  const FCLC_HOST = /(^|\.)((fc-lc\.xyz)|oii\.io)$/;
  const THEMEZON_HOST = /(^|\.)themezon\.net$/;
  const AKNEWZ_HOST = /(^|\.)aknewz\.xyz$/;
  const ARADMAG_HOST = /(^|\.)aradmag\.online$/;
  const FINANCE_HOST = /(^|\.)((financeehelp|cloudhostt|financeguidz|techbixby|loanbixby)\.com)$/;
  const JOBBZHUB_HOST = /(^|\.)jobzhub\.store$/;
  const LNBZ_HOST = /(^|\.)lnbz\.la$/;
  const NERVENTUALKEN_HOST = /(^|\.)nerventualken\.com$/;
  const SAFELINKEARN_HOST = /(^|\.)safelinkearn\.com$/;
  const SPEEDY_LINKS_HOST = /(^|\.)speedy-links\.com$/;
  const TOOLSKITPRO_HOST = /(^|\.)toolskitpro\.net$/;
  const XUT_HOST = /(^|\.)xut\.io$/;
  const CLOUD_UNBLOCKED_GAMES_HOST = /(^|\.)cloud\.unblockedgames\.world$/;
  const CLOUdfAM_HOST = /(^|\.)cloudfam\.io$/;
  const FILESPAYOUTS_HOST = /(^|\.)filespayouts\.com$/;
  const INSHORTURL_IN_HOST = /(^|\.)inshorturl\.in$/;
  const MAHITIMANCH_HOST = /(^|\.)mahitimanch\.in$/;
  const SHRINKME_CLICK_HOST = /(^|\.)shrinkme\.click$/;
  const TOOLKIT_INSHORTURL_HOST = /(^|\.)toolkit\.inshorturl\.com$/;
  const UIIL_INK_HOST = /(^|\.)uiil\.ink$/;
  const VEXFILE_HOST = /(^|\.)vexfile\.com$/;
  const ZDRIVE_HOST = /(^|\.)zdrive\.to$/;
  async function handleForumdinheiro() {
    if (!FORUMDINHEIRO_HOST.test(location.host)) return false;
    log('forumdinheiro family detected, walking stage chain');
    let session;
    try {
      const res = await fetch(`${location.origin}/api/session-info`, { credentials: 'same-origin' });
      session = await res.json();
    } catch {
      return false;
    }
    if (!session || !session.hasSession) return false;
    const total = Number(session.totalStage) || 0;
    const start = Number(session.stageNumber) || 0;
    // Bounded: a corrupt session must not spin the loop forever.
    const maxStages = Math.min(total - start + 1, 25);
    for (let i = 0; i < maxStages; i++) {
      const progress = start + 1 + i;
      const input = encodeURIComponent(JSON.stringify({
        0: { json: { token: session.sessionToken, progress, stageId: session.stageId } },
      }));
      let text;
      try {
        const res = await fetch(
          `${location.origin}/api/trpc/linkSession.nextStage?batch=1&input=${input}`,
          { credentials: 'same-origin', headers: { 'trpc-accept': 'application/jsonl' } },
        );
        text = await res.text();
      } catch {
        return false;
      }
      const m = text.match(/"destinationLink":("(?:[^"\\]|\\.)*")/);
      if (m) {
        try {
          return goto(JSON.parse(m[1]));
        } catch {
          return false;
        }
      }
    }
    log('forumdinheiro: destination link not found');
    return false;
  }

  function decodeTokenValue(raw) {
    const tryB64 = (value) => {
      try {
        const decoded = atob(value);
        return /^https?:\/\//i.test(decoded) ? decoded : null;
      } catch {
        return null;
      }
    };
    const full = tryB64(String(raw).trim());
    if (full) return full;
    const tail = String(raw).match(/[A-Za-z0-9+/]{16,}={0,2}$/);
    return tail ? tryB64(tail[0]) : null;
  }

  async function handleAiiSh() {
    if (!AII_SH_HOST.test(location.host)) return false;
    log('aii.sh detected, solving turnstile then following final button');
    await clickSelectorWhen('button#continue', 9000);
    return openSelectorHref('.btn-primary[href]:not(.disabled)', 9000);
  }

  const handleApkadmin = hostClickHandler(APKADMIN_HOST, '#downloadbtn');
  const handleAvnsgames = hostClickHandler(AVNSGAMES_HOST, '#getnewlink');
  const handleBitly = hostClickHandler(BITLY_HOST, '[id="action:continue"]');
  const handleBlogAdlinkClick = hostClickHandler(BLOG_ADLINK_CLICK_HOST, '.btn.get-link');

  async function handleDatanodes() {
    if (!DATANODES_HOST.test(location.host)) return false;
    log('datanodes detected, walking download stages');
    let acted = await clickSelectorWhen('#method_free:not([disabled])', 9000);
    const free = await waitFor(() => findByText(/Free Download/i), 2000);
    if (free) { fireClick(free); acted = true; }
    const start = await waitFor(() => findByText(/Start Download/i), 2000);
    if (start) { fireClick(start); acted = true; }
    return acted;
  }

  const handleEnMrproblogger = hostClickHandler(EN_MRPROBLOGGER_HOST, '.get-link:not(.disabled)');
  const handleFilekeeper = hostClickHandler(FILEKEEPER_HOST, '#download-button');
  const handleFuckingFast = hostClickHandler(FUCKINGFAST_HOST, '.link-button');
  const handleHorrorpay = hostClickHandler(HORRORPAY_HOST, '.get-link:not(.disabled)');

  async function handleCloudUnblockedGames() {
    if (!CLOUD_UNBLOCKED_GAMES_HOST.test(location.host)) return false;
    let acted = false;
    const start = await waitFor(() => findByText(/Start Verification/i), 1000);
    if (start) { fireClick(start); acted = true; }
    if (await clickSelectorWhen('#verify_button2', 9000)) acted = true;
    if (await clickSelectorWhen('#verify_button', 9000)) acted = true;
    if (await openSelectorHref('#two_steps_btn[href]', 9000)) acted = true;
    return acted;
  }

  const handleCloudfam = hostStageHandler(
    CLOUdfAM_HOST,
    ['#btn-clean-continue[href]', '#cf-btn-free[href]', '#free-btn[href]', '#cf-dl-btn[href]'].map((sel) => ({
      sel,
      open: true,
      timeout: 5000,
    })),
  );
  const handleFilespayouts = hostClickHandler(FILESPAYOUTS_HOST, '#method_free');
  const handleInshorturlIn = hostOpenHandler(INSHORTURL_IN_HOST, '#ts-get-link[href^="https"]', 9000);
  const handleMahitimanch = hostStageHandler(MAHITIMANCH_HOST, ['#link', '#linkx', { sel: '#gtelinkbtn', open: true }]);
  const handleShrinkmeClick = hostStageHandler(SHRINKME_CLICK_HOST, ['.btn-primary:not([disabled])', '.get-link:not(.disabled)']);
  const handleToolkitInshorturl = hostOpenHandler(TOOLKIT_INSHORTURL_HOST, '#lkActions a[href]', 9000);
  const handleUiilInk = hostStageHandler(UIIL_INK_HOST, ['#form-continue [type="submit"]', '#multiLinkBtn:not(.disabled)']);
  const handleVexfile = hostClickHandler(VEXFILE_HOST, '.generate-link:not(.blocked)');
  const handleZdrive = hostStageHandler(ZDRIVE_HOST, ['#freeBtn', '#down_1Form button', '#down_2Form button', '.btn-download:not(.disabled)']);
  const handleAknewz = hostStageHandler(AKNEWZ_HOST, ['#next', '#scroll:not(.hidden)', '[id="surl"]']);
  const handleAradmag = hostStageHandler(ARADMAG_HOST, ['[id^="ow_step"]:last-of-type button', '#offerContinueBtn', '#continueBtn:not([disabled])']);
  const handleFinanceHost = hostStageHandler(FINANCE_HOST, ['#startButton', 'a[href="#getmylink"]', '#getnewlink']);
  const handleJobzhub = hostStageHandler(JOBBZHUB_HOST, ['#next', '#scroll', '#glink', '[id="surl"]']);
  const handleLnbz = hostStageHandler(LNBZ_HOST, ['[id="continue"]', { sel: '.get-link:not(.disabled)', open: true }]);
  const handleNerventualken = hostClickHandler(NERVENTUALKEN_HOST, '[id="go"]');
  const handleSafelinkearn = hostClickHandler(SAFELINKEARN_HOST, '.open-btn');
  const handleSpeedyLinks = hostStageHandler(SPEEDY_LINKS_HOST, ['[data-task]', '.d31-unlock-btn.enabled']);
  const handleToolskitpro = hostStageHandler(TOOLSKITPRO_HOST, ['.show #afterBtn', '#nxt', '#getl']);
  const handleXut = hostStageHandler(XUT_HOST, ['#sl-primary:not([disabled])', { sel: '.get-link:not(.disabled)', open: true }]);
  const handleFclc = hostStageHandler(FCLC_HOST, ['button#hCaptchaShortlink', 'button#submitBtn']);
  const handleThemezon = hostStageHandler(THEMEZON_HOST, ['button#smg-arm:not([disabled])', 'form:not([hidden]) .smg-go:not([disabled])']);

  async function handleIntercelestial() {
    if (!INTERCELESTIAL_HOST.test(location.host)) return false;
    let acted = false;
    for (let i = 0; i < 3; i++) {
      if (await clickSelectorWhen('.myButton', 9000)) acted = true;
    }
    if (await openSelectorHref('#xxc[href]', 9000)) acted = true;
    return acted;
  }

  const handlePahePlus = hostStageHandler(PAHE_PLUS_HOST, [
    '[id="invisibleCaptchaShortlink"]:not([disabled])',
    { sel: '.get-link[href^="https://"]:not(.disabled)', open: true },
  ]);
  const handleDevuploads = hostStageHandler(DEVUPLOADS_HOST, ['#gdl', '#gdlf', '#dln']);

  async function handlePndk() {
    if (!PNDK_HOST.test(location.host)) return false;
    let acted = false;
    // remove #sn-panel best effort
    const panel = document.querySelector ? document.querySelector('#sn-panel') : null;
    if (panel) { try { panel.remove(); } catch {} acted = true; }
    if (await clickSelectorWhen('#continue', 9000)) acted = true;
    const btget = document.querySelector ? document.querySelector('#btget button') : null;
    if (btget) { try { btget.click(); acted=true; } catch {} }
    if (await clickSelectorWhen('#next-btn button', 9000)) acted = true;
    return acted;
  }

  async function handleUp4Ever() {
    if (!UP4EVER_HOST.test(location.host)) return false;
    let acted = false;
    const modal = document.querySelector ? document.querySelector('#u4ab_modal') : null;
    if (modal) { try { modal.remove(); } catch {} acted = true; }
    if (await clickSelectorWhen('button[name="method_free"]', 9000)) acted = true;
    if (await clickSelectorWhen('#downloadbtn', 9000)) acted = true;
    if (await clickSelectorWhen('[type="submit"]:not([disabled])', 9000)) acted = true;
    if (await clickSelectorWhen('#dl2btn', 9000)) acted = true;
    return acted;
  }
  async function handleGeekgrove() {
    if (!GEEKGROVE_HOST.test(location.host)) return false;
    let acted = false;
    const key = new URLSearchParams(location.search).get('key');
    if (key) {
      try {
        const resp = await fetch('/link/process/', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          referrer: 'https://geekgrove.net/',
          body: JSON.stringify({ linkInit: key }),
        });
        const text = await resp.text();
        const match = /href=\\"([^\\]+)/.exec(text);
        if (match && match[1]) { goto(match[1]); acted = true; return acted; }
      } catch {}
    }
    const start = await waitFor(() => document.querySelector('#btnLinkStart'), 9000);
    if (start) { fireClick(start); acted = true; }
    const cont = await waitFor(() => document.querySelector('#btnLinkContinue'), 9000);
    if (cont) { fireClick(cont); acted = true; }
    const lp = await waitFor(() => document.querySelector('#btnLpcont'), 9000);
    if (lp) { fireClick(lp); acted = true; }
    const kbd = await waitFor(() => (document.querySelector('#linkResHeader kbd') || (document.querySelectorAll('#linkResHeader kbd').length ? document.querySelectorAll('#linkResHeader kbd')[document.querySelectorAll('#linkResHeader kbd').length-1] : null)), 9000);
    if (kbd) {
      try { GM_setValue('sl_geekgrove_return_key', kbd.textContent.trim()); acted = true; } catch {}
      try { if (typeof PAGE.close === 'function') PAGE.close(); } catch {}
    }
    return acted;
  }
  const handleFileUploadOrg = hostStageHandler(FILE_UPLOAD_ORG_HOST, ['button[name="method_free"]', '#downloadbtn:not([disabled])']);
  const handleUpfilesgo = hostStageHandler(UPFILESGO_HOST, ['#link-button-free:not([disabled])', '#file-captcha #link-button:not([disabled])']);
  async function handleTokenLink() {
    if (!TOKEN_HOST.test(location.host)) return false;
    log('token shortener detected');
    const resolved = await waitFor(() => {
      const input = document.querySelector('input[name="token"]');
      if (input?.value) {
        const url = decodeTokenValue(input.value);
        if (url) return { kind: 'url', value: url };
      }
      const link = document.querySelector('a.get-link:not(.disabled)[href]');
      if (link?.href && isPlausibleUrl(link.href) && !sameAsCurrent(link.href)) {
        return { kind: 'url', value: link.href };
      }
      return null;
    }, 30000, 800);
    return resolved ? goto(resolved.value) : false;
  }

  async function handleSetcForm() {
    const form = await waitFor(() => {
      const f = document.querySelector(SETC_FORM);
      return f?.action ? f : null;
    }, 4000);
    if (form) {
      log('#setc form found, following action:', form.action);
      return goto(form.action);
    }
    const landing = document.querySelector('form#landing');
    const goValue = landing?.querySelector('[name="go"]')?.value;
    if (!goValue) return false;
    log('#landing form with go field detected');
    const stripped = `aH${goValue.split('aH').slice(1).join('aH')}`;
    const dest = decodeMaybe(stripped);
    if (/^https?:\/\//i.test(dest)) return goto(dest);
    return false;
  }

  async function handleBoostInk() {
    if (!/(^|\.)boost\.ink$/.test(location.host)) return false;
    // Fast-path: some pages carry the base64 destination in body[result].
    try {
      const result = document.body?.getAttribute?.('result');
      if (result) {
        const dest = atob(result);
        if (/^https?:\/\//i.test(dest)) {
          log('boost.ink body[result] fast-path');
          return goto(dest);
        }
      }
    } catch {}
    log('boost.ink detected, fetching page for embedded payload');
    const html = await fetch(location.href, { credentials: 'include' })
      .then((r) => r.text())
      .catch(() => null);
    const chunk = html?.split('bufpsvdhmjybvgfncqfa="')[1]?.split('"')[0];
    if (!chunk) return false;
    try {
      const dest = atob(chunk);
      return /^https?:\/\//i.test(dest) ? goto(dest) : false;
    } catch {
      return false;
    }
  }

  async function handleZafree() {
    if (!ZAFREE_HOST.test(location.host)) return false;
    const linkView = await waitFor('form#link-view', 5000);
    if (linkView) {
      log('za.gl link-view detected, filling coordinates');
      const setVal = (sel, val) => {
        const el = linkView.querySelector(sel);
        if (el) el.value = val;
      };
      setVal('#x', '192');
      setVal('#y', '114');
      setVal('input[name="givenX"]', 'VFl0utOEF6a7BiS8YJdqTg==');
      setVal('input[name="givenY"]', 'rsW06vBB1oIFVpnFz61t5Q==');
      submitFormLoop(linkView, 10);
      const success = await waitFor(() => {
        const dest = document.querySelector('a[href^="http"]');
        return dest && !sameAsCurrent(dest.href) ? dest.href : null;
      }, 10000, 500);
      if (success) {
        log('za.gl destination found after submit');
        return goto(success);
      }
      log('za.gl submit completed but no destination found');
      return true;
    }
    return false;
  }

  async function handleSkipButtonDest() {
    if (!SKIP_BUTTON_HOST.test(location.host)) return false;
    if (location.pathname.startsWith('/ad/locked')) {
      const params = new URLSearchParams(location.search);
      if (params.has('h') && params.has('url')) {
        // Absolute URL: goto() validates http(s) destinations and would
        // silently refuse a relative path.
        return goto(new URL(`/-${params.get('h')}/${params.get('url')}`, location.href).href);
      }
      return false;
    }
    const link = await waitFor(() => {
      const el = document.querySelector('#skip_bu2tton');
      return el?.getAttribute('href') ? el : null;
    }, 60000, 500);
    if (!link) return false;
    const href = link.getAttribute('href');
    log('skip button with dest found');
    try {
      // URL parsing keeps `dest` isolated from trailing params and never
      // throws on malformed percent-encodings (decodeURIComponent did).
      const dest = new URL(href, location.href).searchParams.get('dest');
      if (dest) return goto(dest);
    } catch {}
    return goto(href);
  }

  async function handleLinkvertiseEasy() {
    if (!LINKVERTISE_HOST.test(location.host)) return false;
    const params = new URLSearchParams(location.search);
    let r = params.get('r');
    if (!r && location.hash.includes('r=')) {
      r = new URLSearchParams(location.hash.replace(/^#\??/, '')).get('r');
    }
    if (!r) return false;
    let dest = null;
    try {
      dest = atob(r);
    } catch {}
    if (!dest || !/^https?:\/\//.test(dest)) dest = decodeMaybe(r);
    return /^https?:\/\//.test(dest) ? goto(dest) : false;
  }

  function installBstlarXhrHook() {
    if (PAGE.__slBstlarHooked) return;
    PAGE.__slBstlarHooked = true;
    log('bstlar.com detected, intercepting tasks XHR');
    const originalOpen = XMLHttpRequest.prototype.open;
    const wrappedOpen = function (...args) {
      this.addEventListener('load', async () => {
        try {
          if (!this.responseText?.includes('tasks')) return;
          const response = JSON.parse(this.responseText);
          const linkId = response?.link?.id;
          if (!linkId) return;
          const res = await fetch('https://bstlar.com/api/link-completed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ link_id: linkId }),
          });
          if (!res.ok) return;
          const text = (await res.text()).trim();
          if (/^https?:\/\//.test(text)) goto(text);
        } catch {}
      });
      return originalOpen.apply(this, args);
    };
    XMLHttpRequest.prototype.open = wrappedOpen;
    // Restore original open after 5 minutes to avoid leaking the hook
    const restore = setTimeout(() => {
      if (XMLHttpRequest.prototype.open === wrappedOpen) {
        XMLHttpRequest.prototype.open = originalOpen;
        PAGE.__slBstlarHooked = false;
      }
    }, 300000);
    try {
      if (restore && typeof restore.unref === 'function') restore.unref();
    } catch {}
  }

  async function handleBstlar() {
    if (!BSTLAR_HOST.test(location.host)) return false;
    installBstlarXhrHook();
    return false;
  }

  function solveMathExpression(source) {
    if (!source) return null;
    const sqrtMatch = source.match(/sqrt\s*\(\s*(\d{1,4})\s*\)/i);
    if (sqrtMatch) {
      const n = Number(sqrtMatch[1]);
      return { expr: `sqrt(${n})`, result: Math.round(Math.sqrt(n)) };
    }
    const pattern = /(?:^|[^.\w-])(\d{1,4})\s*([+\-*/x])\s*(\d{1,4})(?![.\-/x*+\d])/gi;
    for (const match of source.matchAll(pattern)) {
      const [, aRaw, opRaw, bRaw] = match;
      // Skip bare resolution strings like 1920x1080 when there is no spaces/prompt.
      if (opRaw.toLowerCase() === 'x' && match[0].indexOf(' ') === -1 && Number(aRaw) >= 100 && Number(bRaw) >= 100) {
        continue;
      }
      const a = Number(aRaw);
      const b = Number(bRaw);
      let result = null;
      switch (opRaw.toLowerCase()) {
        case '+': result = a + b; break;
        case '-': result = a - b; break;
        case '*': case 'x': result = a * b; break;
        case '/': result = b !== 0 ? Math.round(a / b) : null; break;
        default: break;
      }
      if (result !== null) return { expr: `${a} ${opRaw} ${b}`, result };
    }
    return null;
  }

  function solveMathCaptcha(root = document) {
    const input = root.querySelector('input[name*="captcha" i], input[id*="captcha" i], input[placeholder*="captcha" i], input[placeholder*="answer" i]');
    if (!input || (input.value || '').trim() !== '') return false;
    const scope = input.closest?.('form, .captcha, [class*="captcha" i], [id*="captcha" i]') || input.parentElement;
    const localText = scope ? (scope.innerText || scope.textContent || '') : '';
    const solved = solveMathExpression(localText) || solveMathExpression(root.body?.innerText || '');
    if (!solved) return false;
    input.value = String(solved.result);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    log(`math captcha solved: ${solved.expr} = ${solved.result}`);
    return true;
  }

  let boostEnabled = false;
  let cfStandby = false;
  let cfQuiet = false;
  let boostWrap = null;
  let popupWrap = null;
  let focusLock = null;
  let netWrap = null;

  let capturedDestUrl = null;
  let capturedDestConfidence = 0;

  // Network JSON is full of fields named url/link/avatar/api  -  only strong
  // destination-ish fields earn enough confidence to navigate on their own.
  // Weak candidates are recorded on the trace for diagnosis but never act.
  const NET_FIELD_CONFIDENCE = {
    destination: 0.85, final: 0.85, final_url: 0.85, cur_url: 0.85,
    redirect: 0.8, redirect_url: 0.8, redirect_uri: 0.8,
    target: 0.6, go: 0.6,
    url: 0.55, link: 0.55,
  };
  const NET_NAVIGATE_MIN_CONFIDENCE = 0.7;

  function recordNetworkCandidate(raw, field, confidence) {
    try {
      const u = new URL(String(raw).replace(/\\u002F/gi, '/'));
      if (isExternalDestination(u.href)) {
        TRACE.candidates.push({ url: u.href, source: 'network-capture', field, confidence });
        if (confidence > capturedDestConfidence) {
          capturedDestUrl = u.href;
          capturedDestConfidence = confidence;
          log(`destination candidate from network (${field}, ${confidence}):`, u.href);
        }
      }
    } catch {}
  }

  // BypassTools v5 (MIT) technique: loot-link mirrors POST JSON carrying
  // `cur_url` (the destination) to their /tc endpoint. The destination rides
  // in the OUTGOING request body, so response scanning alone never sees it.
  // We only observe -- unlike upstream, requests are never blocked or faked.
  function scanRequestBody(body) {
    if (cfQuiet || cfStandby) return;
    if (typeof body !== 'string' || !body) return;
    if (body.length > NET_CAPTURE_MAX_LENGTH) return;
    if (body.indexOf('cur_url') === -1) return;
    let cur = null;
    try {
      const parsed = JSON.parse(body);
      if (parsed && typeof parsed.cur_url === 'string') cur = parsed.cur_url;
    } catch {}
    if (!cur) {
      const m = body.match(/"cur_url"\s*:\s*"(https?:\/\/[^"\\]+)"/i);
      if (m) cur = m[1];
    }
    if (cur) recordNetworkCandidate(cur, 'cur_url', NET_FIELD_CONFIDENCE.cur_url);
  }

  function installNetworkDestCapture() {
    if (PAGE.__slNetCapturing || cfQuiet || cfStandby) return;
    PAGE.__slNetCapturing = true;
    const scan = (text) => {
      if (cfQuiet || cfStandby) return;
      if (typeof text !== 'string' || text.length > NET_CAPTURE_MAX_LENGTH) return;
      const pattern =
        /"(url|link|cur_url|redirect(?:_url|_uri)?|final(?:_url)?|destination|target|go)"\s*:\s*"(https?:\/\/[^"\\]+)"/gi;
      let match;
      while ((match = pattern.exec(text))) {
        recordNetworkCandidate(match[2], match[1], NET_FIELD_CONFIDENCE[match[1].toLowerCase()] || 0.5);
      }
    };
    const origFetch = PAGE.fetch;
    const fetchBound = origFetch ? origFetch.bind(PAGE) : null;
    const wrappedFetch = fetchBound
      ? (...args) => {
          try {
            scanRequestBody(args[1] && args[1].body);
          } catch {}
          return fetchBound(...args).then((res) => {
            try {
              res.clone().text().then(scan).catch(() => {});
            } catch {}
            return res;
          });
        }
      : null;
    if (wrappedFetch) PAGE.fetch = wrappedFetch;
    const origSend = XMLHttpRequest.prototype.send;
    const wrappedSend = function (...args) {
      try {
        scanRequestBody(args[0]);
      } catch {}
      if (!cfQuiet && !cfStandby) {
        this.addEventListener('load', () => {
          try {
            scan(this.responseText);
          } catch {}
        });
      }
      return origSend.apply(this, args);
    };
    XMLHttpRequest.prototype.send = wrappedSend;
    netWrap = { origFetch, wrappedFetch, origSend, wrappedSend };
  }

  function disableNetCapture() {
    PAGE.__slNetCapturing = false;
    if (!netWrap) return;
    try {
      if (netWrap.wrappedFetch && PAGE.fetch === netWrap.wrappedFetch) PAGE.fetch = netWrap.origFetch;
      if (XMLHttpRequest.prototype.send === netWrap.wrappedSend) XMLHttpRequest.prototype.send = netWrap.origSend;
    } catch {}
    netWrap = null;
  }

  async function handleNetworkCapture() {
    if (!capturedDestUrl) return false;
    if (capturedDestConfidence < NET_NAVIGATE_MIN_CONFIDENCE) {
      log(`network candidate below confidence threshold (${capturedDestConfidence})  -  not navigating`);
      return false;
    }
    log('using network-captured destination');
    return goto(capturedDestUrl);
  }

  function prepareBoost(factor = BOOST_FACTOR) {
    if (boostWrap || cfQuiet || cfStandby) return;
    // AdLinkFly (urlike.net etc) enforces a real server-side countdown
    // (counter_value=5s). Boosting fires its XHR before the server allows it,
    // which shows alert("Bad Request") and blocks behind a modal.
    if (ADLINKFLY_HOSTS.test(location.host)) return;
    // Two tiers, decided once at install: without any captcha widget the
    // countdowns can run much hotter; with one present stay conservative --
    // widget timing telemetry breaks under aggressive speed-up.
    const aggressive = !captchaPresent();
    const f = aggressive ? BOOST_FAST_FACTOR : factor;
    const minDelay = aggressive ? BOOST_FAST_MIN_DELAY : BOOST_MIN_DELAY;
    const maxDelay = aggressive ? BOOST_FAST_MAX_DELAY : BOOST_MAX_DELAY;
    const floorMs = aggressive ? BOOST_FAST_FLOOR_MS : BOOST_FLOOR_MS;
    const originalTimeout = PAGE.setTimeout.bind(PAGE);
    const originalInterval = PAGE.setInterval.bind(PAGE);
    const speedUp = (delay) =>
      typeof delay === 'number' && delay > minDelay && delay <= maxDelay ? Math.max(floorMs, Math.floor(delay / f)) : delay;
    const wrappedTimeout = (handler, delay, ...rest) =>
      originalTimeout(handler, boostEnabled && !cfQuiet ? speedUp(delay) : delay, ...rest);
    const wrappedInterval = (handler, delay, ...rest) =>
      originalInterval(handler, boostEnabled && !cfQuiet ? speedUp(delay) : delay, ...rest);
    boostWrap = { origTimeout: PAGE.setTimeout, origInterval: PAGE.setInterval, wrappedTimeout, wrappedInterval };
    PAGE.setTimeout = wrappedTimeout;
    PAGE.setInterval = wrappedInterval;
  }

  function disableBoost() {
    boostEnabled = false;
    if (!boostWrap) return;
    try {
      if (PAGE.setTimeout === boostWrap.wrappedTimeout) PAGE.setTimeout = boostWrap.origTimeout;
      if (PAGE.setInterval === boostWrap.wrappedInterval) PAGE.setInterval = boostWrap.origInterval;
    } catch {}
    boostWrap = null;
  }

  function enableBoost() {
    if (cfQuiet || cfStandby) return;
    if (!boostEnabled) {
      boostEnabled = true;
      log('timers boosted');
    }
  }

  function blockPopups() {
    if (popupWrap || cfQuiet || cfStandby) return;
    const originalOpen = PAGE.open;
    const wrappedOpen = function blockedOpen(url) {
      if (cfQuiet || cfStandby) {
        return typeof originalOpen === 'function' ? originalOpen.call(PAGE, url) : null;
      }
      log('popup blocked:', url || 'about:blank');
      return null;
    };
    const clickGuard = (event) => {
      if (cfQuiet || cfStandby) return;
      const anchor = event.target.closest?.('a[target="_blank"]');
      if (anchor && looksLikeShortlink()) {
        event.preventDefault();
        log('click popup blocked:', anchor.href);
      }
    };
    PAGE.open = wrappedOpen;
    document.addEventListener('click', clickGuard, true);
    popupWrap = { originalOpen, wrappedOpen, clickGuard };
  }

  function disablePopups() {
    if (!popupWrap) return;
    try {
      if (PAGE.open === popupWrap.wrappedOpen) PAGE.open = popupWrap.originalOpen;
      document.removeEventListener('click', popupWrap.clickGuard, true);
    } catch {}
    popupWrap = null;
  }

  function restoreFocus() {
    if (focusLock || cfQuiet || cfStandby) return;
    const saved = {
      onblur: PAGE.onblur,
      onmouseleave: PAGE.onmouseleave,
      props: ['hidden', 'webkitHidden', 'visibilityState', 'webkitVisibilityState'],
      own: {},
      listener: (event) => event.stopImmediatePropagation(),
      types: ['visibilitychange', 'blur', 'mouseleave'],
    };
    focusLock = saved;
    try {
      for (const prop of saved.props) {
        saved.own[prop] = Object.getOwnPropertyDescriptor(document, prop) || null;
        Object.defineProperty(document, prop, {
          get: () => (prop.includes('State') ? 'visible' : false),
          configurable: true,
        });
      }
      saved.own.hasFocus = Object.getOwnPropertyDescriptor(document, 'hasFocus') || null;
      PAGE.onblur = null;
      PAGE.onmouseleave = null;
      document.hasFocus = () => true;
      for (const type of saved.types) {
        document.addEventListener(type, saved.listener, true);
      }
    } catch (error) {
      log('failed to restore focus:', error.message);
    }
  }

  function disableFocusLock() {
    if (!focusLock) return;
    try {
      for (const prop of focusLock.props) {
        const own = Object.getOwnPropertyDescriptor(document, prop);
        if (!own) continue;
        if (focusLock.own[prop]) Object.defineProperty(document, prop, focusLock.own[prop]);
        else if (own.configurable) delete document[prop];
      }
      PAGE.onblur = focusLock.onblur;
      PAGE.onmouseleave = focusLock.onmouseleave;
      const ownFocus = Object.getOwnPropertyDescriptor(document, 'hasFocus');
      if (focusLock.own.hasFocus) Object.defineProperty(document, 'hasFocus', focusLock.own.hasFocus);
      else if (ownFocus && ownFocus.configurable) delete document.hasFocus;
      for (const type of focusLock.types) {
        try {
          document.removeEventListener(type, focusLock.listener, true);
        } catch {}
      }
    } catch {}
    focusLock = null;
  }

  let interactionGuard = null;

  function enableInteractions() {
    if (!interactionGuard) {
      interactionGuard = {
        types: ['contextmenu', 'copy', 'cut', 'selectstart', 'dragstart'],
        listener: (event) => event.stopPropagation(),
        installed: new Set(),
        domReadyHooked: false,
      };
    }
    for (const type of interactionGuard.types) {
      if (interactionGuard.installed.has(type)) continue;
      document.addEventListener(type, interactionGuard.listener, true);
      interactionGuard.installed.add(type);
    }
    // Clean up immediately (handles SPAs and re-navigations).
    cleanupInteractions();
    if (!interactionGuard.domReadyHooked) {
      interactionGuard.domReadyHooked = true;
      PAGE.addEventListener('DOMContentLoaded', () => cleanupInteractions(), { once: true });
    }
  }

  function cleanupInteractions() {
    for (const el of document.querySelectorAll('[oncontextmenu], [onselectstart], [ondragstart]')) {
      for (const attr of ['oncontextmenu', 'onselectstart', 'ondragstart']) {
        if (el.hasAttribute(attr)) el.removeAttribute(attr);
      }
    }
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule.selectorText && rule.style?.userSelect === 'none' && rule.selectorText !== '*::-moz-selection') {
            rule.style.userSelect = 'auto';
          }
        }
      } catch {}
    }
  }

  // One observer per page, capped: ad-heavy pages mutate constantly and the
  // old code re-scanned every div/section/aside/dialog on each mutation batch,
  // forcing layout for every element forever.
  let bannerSweeper = null;

  function removeAdblockBanners() {
    if (bannerSweeper) return;
    const state = { sweeps: 0, maxSweeps: 30, timer: null, observer: null };
    bannerSweeper = state;
    const stop = () => {
      try {
        if (state.observer) state.observer.disconnect();
      } catch {}
      state.observer = null;
      state.timer = null;
    };
    const sweep = () => {
      if (state.timer) return;
      state.timer = setTimeout(() => {
        state.timer = null;
        state.sweeps += 1;
        const banners = [];
        for (const el of document.querySelectorAll('div, section, aside, dialog')) {
          // Cheap prefilter before the layout-forcing reads below.
          const raw = el.textContent || '';
          if (raw.length === 0 || raw.length > 2000) continue;
          const text = (el.innerText || '').trim();
          if (text.length === 0 || text.length >= 2000 || !ADBLOCK_BANNER.test(text)) continue;
          if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
          banners.push(el);
        }
        for (const banner of banners) {
          log('anti-adblock banner removed');
          banner.remove();
        }
        if (state.sweeps >= state.maxSweeps) stop();
      }, 500);
    };
    // Sweep immediately on first call (DOMContentLoaded may already have fired
    // or the page is an SPA that won't fire it again).
    sweep();
    PAGE.addEventListener('DOMContentLoaded', sweep, { once: true });
    try {
      if (document.documentElement) {
        state.observer = new MutationObserver(sweep);
        state.observer.observe(document.documentElement, { childList: true, subtree: true });
      }
    } catch {}
  }

  let lootInspect = null;

  // Installed at document-start on loot-link hosts: snapshots every response
  // until the rule runs and decides which URLs matter (CDN_DOMAIN/syncer come
  // from the page's `p` global, unavailable before its inline scripts run).
  function installLootLinkFetchCapture() {
    if (PAGE.__slLootCapInstalled) return;
    PAGE.__slLootCapInstalled = true;
    const origFetch = window.fetch ? window.fetch.bind(window) : null;
    if (!origFetch) return;
    const pending = [];
    PAGE.__slLootPending = pending;
    window.fetch = async function (url, ...opts) {
      const res = await origFetch(url, ...opts);
      if (typeof url === 'string') {
        const snapshot = { url, clone: () => res.clone() };
        if (lootInspect) Promise.resolve().then(() => lootInspect(snapshot)).catch(() => {});
        else if (pending.length < 24) pending.push(snapshot);
      }
      return res;
    };
    // Restore original fetch after 5 minutes to avoid leaking the hook
    const restore = setTimeout(() => {
      if (window.fetch && window.fetch !== origFetch) {
        window.fetch = origFetch;
        PAGE.__slLootCapInstalled = false;
      }
    }, 300000);
    try {
      if (restore && typeof restore.unref === 'function') restore.unref();
    } catch {}
  }

  // LootLabs link-view: the destination rides in `?cc=` as base64url JSON
  // ({link: "..."}), occasionally wrapped in a second base64 layer. Decoded
  // locally, so the destination never has to go through a resolver API.
  // Technique from nazarhktwitch/lootlabs-bypass (MIT).
  const LOOT_REWARD_HOST = /(^|\.)loot-reward\.com$/;

  function decodeLootRewardCc(raw) {
    let current = String(raw || '').trim();
    if (!current) return null;
    for (let i = 0; i < 3; i++) {
      let text;
      try {
        const b64 = current.replace(/-/g, '+').replace(/_/g, '/');
        text = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
      } catch {
        return null;
      }
      let parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        current = text;
        continue;
      }
      const link = typeof parsed?.link === 'string' ? parsed.link : null;
      return link && isPlausibleUrl(link) ? link : null;
    }
    return null;
  }

  async function handleLootReward() {
    if (!LOOT_REWARD_HOST.test(location.host)) return false;
    const cc = new URLSearchParams(location.search).get('cc');
    if (!cc) return false;
    const dest = decodeLootRewardCc(cc);
    if (!dest) {
      log('loot-reward: cc did not decode to a destination');
      return false;
    }
    log('loot-reward: destination decoded locally');
    return goto(dest);
  }

  async function handleLootLinkLocal() {
    if (!LOOTLINK_HOST.test(location.host)) return false;
    // Local bypass derived from d15c0rdh4ckr's "loot-link.com bypasser" (GreasyFork #483207, MIT).
    const p = await readGlobal('p', (v) => v && v.KEY && v.TID && v.CDN_DOMAIN);
    if (!p) { log('LootLink: global p unavailable, falling back'); return false; }
    log('LootLink: installing local bypass (MIT, d15c0rdh4ckr #483207)');
    let initData = null, syncer = null, sessionData = null, resolved = false;
    async function absorb(snapshot) {
      const text = await snapshot.clone().text();
      if (snapshot.url.includes(p.CDN_DOMAIN)) {
        initData = JSON.parse('[' + text.slice(1, -2) + ']');
        syncer = initData[10];
      } else if (syncer && snapshot.url.includes(syncer) && !sessionData) {
        sessionData = JSON.parse(text);
        doBypass();
      }
    }
    function doBypass() {
      try {
        const urid = sessionData[0].urid;
        let server = initData[9];
        server = (Number(String(urid).substr(-5)) % 3) + '.' + server;
        try { fetch(sessionData[0].action_pixel_url).catch(() => {}); } catch (e) {}
        const ws = new WebSocket(`wss://${server}/c?uid=${urid}&cat=54&key=${p.KEY}`);
        ws.onopen = async () => {
          try {
            await fetch(`https://${server}/st?uid=${urid}&cat=54`, { method: 'POST' }).catch(() => {});
            await fetch(`https://${syncer}/td?ac=1&urid=${urid}&&cat=54&tid=${p.TID}`).catch(() => {});
          } catch (e) {}
        };
        ws.onmessage = (ev) => {
          if (resolved) return;
          if (typeof ev.data === 'string' && ev.data.startsWith('r:')) {
            const data = xorDecode(ev.data.split(':')[1]);
            if (/^https?:\/\//i.test(data)) { resolved = true; log('LootLink: local destination obtained'); goto(data); }
          }
        };
      } catch (e) { log('LootLink bypass error: ' + e.message); }
    }
    const pending = PAGE.__slLootPending;
    if (pending) {
      const queued = pending.splice(0);
      for (const snapshot of queued) {
        try {
          await absorb(snapshot);
        } catch (e) {
          log('LootLink: buffered response parse failed:', e.message);
        }
      }
    }
    lootInspect = absorb;
    if (resolved) return true;
    return await waitFor(() => (resolved ? true : null), 15000);
  }

  // Image hosts (adsbypasser families): strip common overlays, then follow
  // the direct image link -- either an anchor pointing at the file or the main
  // <img> itself.
  async function handleImageHost() {
    if (!IMAGE_HOSTS.test(location.host)) return false;
    // Chevereto-family fast-path: the direct file is advertised in the head.
    try {
      const imageSrc = document.querySelector('link[rel="image_src"]');
      if (imageSrc?.href && isPlausibleUrl(imageSrc.href) && !sameAsCurrent(imageSrc.href)) {
        log('image-host: following image_src link');
        return goto(imageSrc.href);
      }
    } catch {}
    for (const sel of ['.overlay', '#overlay', '.modal-backdrop', '[class*="overlay" i]', '#adblock-bg']) {
      try {
        document.querySelectorAll(sel).forEach((el) => {
          if (el.querySelector?.('#image, img.main-image, img.img-responsive, img[src*="/images/"], a.direct-link')) return;
          el.remove();
        });
      } catch {}
    }
    const anchorSelectors = [
      'a.direct-link',
      'a.btn-download',
      'a.download-button',
      'a[download]',
      'a[href$=".jpg"]',
      'a[href$=".jpeg"]',
      'a[href$=".png"]',
      'a[href$=".gif"]',
      'a[href$=".webp"]',
    ];
    for (const sel of anchorSelectors) {
      const a = document.querySelector(sel);
      if (a?.href && isPlausibleUrl(a.href) && !sameAsCurrent(a.href)) {
        log('image-host: following direct link');
        return goto(a.href);
      }
    }
    for (const sel of ['#image', 'img.main-image', 'img.img-responsive', 'img[src*="/images/"]', 'meta[property="og:image"]']) {
      const el = document.querySelector(sel);
      const src = el?.content || el?.src;
      if (src && isPlausibleUrl(src) && /\.(png|jpe?g|gif|webp|bmp)(\?|$)/i.test(src) && !sameAsCurrent(src)) {
        log('image-host: navigating to the main image');
        return goto(src);
      }
    }
    return false;
  }

  // katfile's free-download control is `.btn.btn-default`, which the generic
  // file-host selector list does not cover; if it is absent, file-host still
  // gets a turn on the same page.
  const KATFILE_HOST = /(^|\.)katfile\.(vip|co|com)$/;

  async function handleKatfile() {
    if (!KATFILE_HOST.test(location.host)) return false;
    // a#dlink is the final file link: leave it to file-host instead of
    // clicking a bootstrap button that may only be a modal control.
    if (document.querySelector('a[id="dlink"][href]')) return false;
    return clickWhen('.btn.btn-default', 8000);
  }

  // File hosts (adsbypasser families): wait out whatever timer the page uses,
  // then click the free-download control.
  async function handleFileHost() {
    if (!FILE_HOSTS.test(location.host)) return false;
    const findDownload = () =>
      findByText(/^(free\s+)?(download|generate\s+link)(\s+now)?$/i) ||
      document.querySelector('#downloadbtn, #download-button, #download, #btnproceedsubmit, .btn-download, .secondary, a[download], a[id="dlink"][href], form[action*="download"] button[type="submit"]');
    let target = findDownload();
    if (!target) {
      log('file-host: waiting for the download control');
      await waitFor(() => (findDownload() ? true : null), 20000, 500);
      target = findDownload();
    }
    if (!target) return false;
    if (target.tagName === 'A' && target.href && isPlausibleUrl(target.href) && !sameAsCurrent(target.href)) {
      return goto(target.href);
    }
    fireClick(target);
    log('file-host: download control clicked');
    return true;
  }

  // Paste extraction: some shorteners hide the destination in a paste site
  // (pastebin, rentry, etc.). Extract URLs from the paste content and follow
  // the first valid external destination.
  const PASTE_HOSTS = /(^|\.)(pastebin\.com|rentry\.co|pastelink\.com|justpaste\.it|paste\.ee|hastebin\.com|ghostbin\.co|controlc\.com|paste\.org|pasteebins\.com|spacebin\.in)$/;
  async function handlePasteExtract() {
    if (!PASTE_HOSTS.test(location.host)) return false;
    log('paste-extract: extracting URLs from paste content');
    const text = document.body?.innerText || '';
    const urls = text.match(/https?:\/\/[^\s<>"')\]]+/g) || [];
    for (const url of urls) {
      if (isExternalDestination(url)) {
        log('paste-extract: found destination in paste');
        return goto(url);
      }
    }
    log('paste-extract: no valid destination found in paste');
    return false;
  }

  // Weakest evidence in the cascade (0.55): a lone external exit may well be
  // the destination, but only when nothing stronger appeared. Declared last on
  // purpose; the confidence is recorded so the trace shows why it acted.
  const SINGLE_EXTERNAL_CONFIDENCE = 0.55;
  async function runSingleExternalLink(settleMs = 4000) {
    await sleep(settleMs);
    const dest = findExternalExit();
    if (!dest) return false;
    TRACE.candidates.push({ url: dest, source: 'single-external-link', confidence: SINGLE_EXTERNAL_CONFIDENCE });
    return goto(dest);
  }

    async function handleWpContentLock(timeoutMs = 25000) {
      log('WordPress content-lock pattern detected');
      const btn = await waitFor(() => {
        const candidates = document.querySelectorAll('a.btn, button.btn, .getmylink, .getmylink a, .wp2continuelink, .wp2continuelink a, #wp2continue, #getmylink, #getnewlink');
        for (const el of candidates) {
          if (visible(el) && el.href && isPlausibleUrl(el.href) && !sameAsCurrent(el.href)) return el;
        }
        const generic = findByText(/\b(get\s+link|continue|proceed|download\s+now)\b/i);
        if (generic && visible(generic) && generic.href && isPlausibleUrl(generic.href) && !sameAsCurrent(generic.href)) return generic;
        return null;
      }, timeoutMs, 500);
      if (!btn) {
        log('content-lock: no external button found after wait');
        return false;
      }
      log('content-lock: navigating to', btn.href);
      return goto(btn.href);
    }

  async function handleCuturl() {
    if (!/(^|\.)cuturl\.cc$/.test(location.host)) return false;
    const dest = new URLSearchParams(location.search).get('goto');
    return dest && isPlausibleUrl(dest) ? goto(dest) : false;
  }

  const GENERIC_RULES = [
    { name: 'cuturl', when: () => /(^|\.)cuturl\.cc$/.test(location.host), run: handleCuturl },
    { name: 'imagetwist-family', when: () => IMAGETWIST_HOST.test(location.host), run: handleImagetwistFamily },
    { name: 'fastpic', when: () => /(^|\.)fastpic\.org$/.test(location.host), run: handleFastpic },
    { name: 'imgtraffic', when: () => /(^|\.)imgtraffic\.com$/.test(location.host), run: handleImgtraffic },
    { name: 'imgair', when: () => IMGAIR_HOST.test(location.host), run: handleImgair },
    { name: 'image-host', when: () => IMAGE_HOSTS.test(location.host), run: handleImageHost },
    { name: 'safefileku', when: () => SAFEFILEKU_HOST.test(location.host), run: handleSafefileku },
    { name: 'katfile', when: () => KATFILE_HOST.test(location.host), run: handleKatfile },
    // These two hosts are also in FILE_HOSTS; file-host waits 20s for a
    // download control before yielding, so their dedicated rules go first.
    { name: 'cloudfam', when: () => CLOUdfAM_HOST.test(location.host), run: handleCloudfam },
    { name: 'upfilesgo', when: () => UPFILESGO_HOST.test(location.host), run: handleUpfilesgo },
    { name: 'file-host', when: () => FILE_HOSTS.test(location.host), run: handleFileHost },
    { name: 'ouo', when: () => OUO_HOST.test(location.host), run: handleOuo },
    { name: 'adfoc', when: () => ADFOC_FAMILY.test(location.host), run: handleAdFoc },
    { name: 'close-interstitial', when: () => CLOSE_INTERSTITIAL_HOST.test(location.host), run: handleCloseInterstitial },
    { name: 'rekonise', when: () => REKONISE_HOST.test(location.host), run: handleRekonise },
    { name: 'mboost', when: () => MBOOST_HOST.test(location.host), run: handleMboost },
    { name: 'loot-reward', when: () => LOOT_REWARD_HOST.test(location.host), run: handleLootReward },
    { name: 'lootlink-local', when: () => LOOTLINK_HOST.test(location.host), run: handleLootLinkLocal },
    { name: 'lootlabs', when: () => LOOTLABS_HOST.test(location.host), run: handleLootlabs },
    { name: 'aylink-family', when: () => AYLINK_HOST.test(location.host), run: handleAylink },
    { name: 'bcvc', when: () => BCVC_HOST.test(location.host), run: handleBcVc },
    { name: 'skip-button-dest', when: () => SKIP_BUTTON_HOST.test(location.host), run: handleSkipButtonDest },
    { name: 'bstlar', when: () => BSTLAR_HOST.test(location.host), run: handleBstlar },
    { name: 'goo-st', when: () => GOO_ST_HOST.test(location.host), run: handleGooSt },
    { name: '1ink', when: () => /(^|\.)1ink\.cc$/.test(location.host), run: handle1ink },
    { name: 'cpmlink', when: () => /(^|\.)cpmlink\.net$/.test(location.host), run: handleCpmlink },
    { name: 'thinfi', when: () => /(^|\.)thinfi\.com$/.test(location.host), run: handleThinfi },
    { name: 'kimochi', when: () => /(^|\.)kimochi\.info$/.test(location.host), run: handleKimochi },
    { name: 'a2zapk', when: () => /(^|\.)a2zapk\.(io|dev)$/.test(location.host), run: handleA2zapk },
    { name: 'blogmado', when: () => /(^|\.)blogmado\.com$/.test(location.host), run: handleBlogmado },
    { name: 'mangalist', when: () => /(^|\.)mangalist\.org$/.test(location.host), run: handleMangalist },
    { name: 'linegee', when: () => /(^|\.)linegee\.net$/.test(location.host), run: handleLinegee },
    { name: 'imagetwist-netlify', when: () => /^imagetwist\.netlify\.app$/.test(location.host), run: handleImagetwistNetlify },
    { name: 'urlgalleries', when: () => /(^|\.)urlgalleries\.net$/.test(location.host), run: handleUrlgalleries },
    { name: 'hen-tay', when: () => /(^|\.)hen-tay\.net$/.test(location.host), run: handleHenTay },
    { name: 'wpsafe-anchor', when: () => WPSAFE_ANCHOR_HOST.test(location.host), run: handleWpsafeAnchor },
    { name: 'tribuntekno', when: () => /(^|\.)tribuntekno\.com$/.test(location.host), run: handleTribuntekno },
    { name: 'cuttty', when: () => /(^|\.)(cuttty\.com|cuty\.io)$/.test(location.host), run: handleCuttty },
    { name: 'fir3', when: () => /(^|\.)fir3\.net$/.test(location.host), run: handleFir3 },
    { name: 'gplinks', when: () => /(^|\.)gplinks\.(co|com)$/.test(location.host), run: handleGplinks },
    { name: 'sl-primary', when: () => SL_PRIMARY_HOST.test(location.host), run: handleSlPrimary },
    { name: 'icutlink', when: () => ICUTLINK_HOST.test(location.host), run: handleIcutlink },
    { name: 'turkdown', when: () => /^link\.turkdown\.com$/.test(location.host), run: handleTurkdown },
    { name: 'tutwuri', when: () => /(^|\.)tutwuri\.id$/.test(location.host), run: handleTutwuri },
    { name: 'exeo-app', when: () => EXEO_HOST.test(location.host), run: handleExeoApp },
    { name: 'exe-urls', when: () => EXE_URLS_HOST.test(location.host), run: handleExeUrls },
    { name: 'lnk2', when: () => /(^|\.)lnk2\.cc$/.test(location.host), run: handleLnk2 },
    { name: 'spaste', when: () => /^www\.spaste\.com$/.test(location.host), run: handleSpaste },
    { name: 'f95zone', when: () => /(^|\.)f95zone\.to$/.test(location.host), run: handleF95zone },
    { name: 'rlu-preview', when: () => /^preview\.rlu\.ru$/.test(location.host), run: handleRlu },
    { name: 'adshnk', when: () => /(^|\.)(adshnk\.com|ashnk\.com|shrink-service\.it)$/.test(location.host), run: handleAdshnk },
    { name: 'similarsites', when: () => /(^|\.)similarsites\.com$/.test(location.host), run: handleSimilarsites },
    { name: 'simpcity', when: () => /(^|\.)simpcity\.cr$/.test(location.host), run: handleSimpcity },
    { name: 'lolinez', when: () => /^www\.lolinez\.com$/.test(location.host), run: handleLolinez },
    { name: 'urlcash', when: () => /(^|\.)urlcash\.com$/.test(location.host), run: handleUrlcash },
    { name: 'go-linkify', when: () => /^go\.linkify\.ru$/.test(location.host), run: handleGoLinkify },
    { name: 'network-loop', when: () => /(^|\.)network-loop\.com$/.test(location.host), run: handleNetworkLoop },
    { name: 'get-click2', when: () => /^get-click2\.blogspot\.com$/.test(location.host), run: handleGetClick2 },
    { name: 'aii-sh', when: () => AII_SH_HOST.test(location.host), run: handleAiiSh },
    { name: 'srnky', when: () => SRNKY_HOST.test(location.host), run: handleSrnky },
    { name: 'apkadmin', when: () => APKADMIN_HOST.test(location.host), run: handleApkadmin },
    { name: 'avnsgames', when: () => AVNSGAMES_HOST.test(location.host), run: handleAvnsgames },
    { name: 'bitly', when: () => BITLY_HOST.test(location.host), run: handleBitly },
    { name: 'blog-adlink-click', when: () => BLOG_ADLINK_CLICK_HOST.test(location.host), run: handleBlogAdlinkClick },
    { name: 'datanodes', when: () => DATANODES_HOST.test(location.host), run: handleDatanodes },
    { name: 'en-mrproblogger', when: () => EN_MRPROBLOGGER_HOST.test(location.host), run: handleEnMrproblogger },
    { name: 'filekeeper', when: () => FILEKEEPER_HOST.test(location.host), run: handleFilekeeper },
    { name: 'fucking-fast', when: () => FUCKINGFAST_HOST.test(location.host), run: handleFuckingFast },
    { name: 'horrorpay', when: () => HORRORPAY_HOST.test(location.host), run: handleHorrorpay },
    { name: 'cloud-unblockedgames', when: () => CLOUD_UNBLOCKED_GAMES_HOST.test(location.host), run: handleCloudUnblockedGames },
    { name: 'filespayouts', when: () => FILESPAYOUTS_HOST.test(location.host), run: handleFilespayouts },
    { name: 'inshorturl-in', when: () => INSHORTURL_IN_HOST.test(location.host), run: handleInshorturlIn },
    { name: 'mahitimanch', when: () => MAHITIMANCH_HOST.test(location.host), run: handleMahitimanch },
    { name: 'shrinkme-click', when: () => SHRINKME_CLICK_HOST.test(location.host), run: handleShrinkmeClick },
    { name: 'toolkit-inshorturl', when: () => TOOLKIT_INSHORTURL_HOST.test(location.host), run: handleToolkitInshorturl },
    { name: 'uiil-ink', when: () => UIIL_INK_HOST.test(location.host), run: handleUiilInk },
    { name: 'vexfile', when: () => VEXFILE_HOST.test(location.host), run: handleVexfile },
    { name: 'zdrive', when: () => ZDRIVE_HOST.test(location.host), run: handleZdrive },
    { name: 'aknewz', when: () => AKNEWZ_HOST.test(location.host), run: handleAknewz },
    { name: 'aradmag', when: () => ARADMAG_HOST.test(location.host), run: handleAradmag },
    { name: 'finance-host', when: () => FINANCE_HOST.test(location.host), run: handleFinanceHost },
    { name: 'jobzhub', when: () => JOBBZHUB_HOST.test(location.host), run: handleJobzhub },
    { name: 'lnbz', when: () => LNBZ_HOST.test(location.host), run: handleLnbz },
    { name: 'nerventualken', when: () => NERVENTUALKEN_HOST.test(location.host), run: handleNerventualken },
    { name: 'safelinkearn', when: () => SAFELINKEARN_HOST.test(location.host), run: handleSafelinkearn },
    { name: 'speedy-links', when: () => SPEEDY_LINKS_HOST.test(location.host), run: handleSpeedyLinks },
    { name: 'toolskitpro', when: () => TOOLSKITPRO_HOST.test(location.host), run: handleToolskitpro },
    { name: 'xut', when: () => XUT_HOST.test(location.host), run: handleXut },
    { name: 'fclc', when: () => FCLC_HOST.test(location.host), run: handleFclc },
    { name: 'themezon', when: () => THEMEZON_HOST.test(location.host), run: handleThemezon },
    { name: 'intercelestial', when: () => INTERCELESTIAL_HOST.test(location.host), run: handleIntercelestial },
    { name: 'pahe-plus', when: () => PAHE_PLUS_HOST.test(location.host), run: handlePahePlus },
    { name: 'devuploads', when: () => DEVUPLOADS_HOST.test(location.host), run: handleDevuploads },
    { name: 'pndk', when: () => PNDK_HOST.test(location.host), run: handlePndk },
    { name: 'up-4ever', when: () => UP4EVER_HOST.test(location.host), run: handleUp4Ever },
    { name: 'geekgrove', when: () => GEEKGROVE_HOST.test(location.host), run: handleGeekgrove },
    { name: 'file-upload-org', when: () => FILE_UPLOAD_ORG_HOST.test(location.host), run: handleFileUploadOrg },
    { name: 'forumdinheiro', when: () => FORUMDINHEIRO_HOST.test(location.host), run: handleForumdinheiro },
    { name: 'token-link', when: () => TOKEN_HOST.test(location.host), run: handleTokenLink },
    { name: 'wp-content-lock', when: () => WP_CONTENT_LOCK_HOST.test(location.host), run: handleWpContentLock },
    { name: 'zafree-link-view', when: () => ZAFREE_HOST.test(location.host), run: handleZafree },
    { name: 'setc-form', when: () => document.querySelector('form#setc, form#landing [name="go"]') !== null, run: handleSetcForm },
    { name: 'boost-ink', when: () => /(^|\.)boost\.ink$/.test(location.host), run: handleBoostInk },
    { name: 'linkvertise-easy', when: () => LINKVERTISE_HOST.test(location.host), run: handleLinkvertiseEasy },
    {
      name: 'adlinkfly-hosts',
      when: () => ADLINKFLY_HOSTS.test(location.host),
      run: handleAdLinkFly,
    },
    {
      name: 'external-service',
      when: () => BYPASS_SERVICE_URL.test(location.href),
      run: handleExternalService,
    },
    { name: 'network-capture', when: () => looksLikeShortlink(), run: handleNetworkCapture },
    { name: 'url-destination', when: () => looksLikeShortlink(), run: async () => goto(extractDestFromParams()) },
    { name: 'adlinkfly', when: () => looksLikeShortlink(), run: handleAdLinkFly },
    { name: 'adlinkfly-captcha', when: () => looksLikeShortlink(), run: handleInvisibleCaptcha },
    { name: 'go-link-form', when: () => looksLikeShortlink(), run: handleGoLinkForm },
    { name: 'wpsafelink', when: () => looksLikeShortlink(), run: handleWpSafeLink },
    { name: 'math-captcha', when: () => looksLikeShortlink(), run: async () => {
        await waitFor(() => document.querySelector('input[name*="captcha" i], input[id*="captcha" i]'), 10000);
        return solveMathCaptcha();
      } },
    { name: 'final-button', when: () => looksLikeShortlink(), run: handleButtons },
    { name: 'service-last-resort', when: () => /^bypass\.tools$/.test(location.host), run: handleServiceLastResort },
    { name: 'bypass-city', when: genericGate, run: handleBypassCity },
    { name: 'paste-extract', when: () => PASTE_HOSTS.test(location.host), run: handlePasteExtract },
    { name: 'captcha-manual', when: genericGate, run: handleManualCaptcha },
    { name: 'single-external-link', when: genericGate, run: runSingleExternalLink },
  ];

  function registerMenu() {
    GM_registerMenuCommand(
      disabled() ? 'Enable on this site' : 'Disable on this site',
      () => {
        const off = GM_getValue('disabled_hosts', {});
        if (off[location.host]) delete off[location.host];        else off[location.host] = true;
        GM_setValue('disabled_hosts', off);
        location.reload();
      },
    );
    GM_registerMenuCommand(
      `Debug logs: ${VERBOSE ? 'ON' : 'OFF'} (click to toggle)`,
      () => {
        VERBOSE = !VERBOSE;
        GM_setValue('verbose', VERBOSE);
        location.reload();
      },
    );
    GM_registerMenuCommand('Report false positive on this page', () => {
      reportFalsePositive();
    });
    GM_registerMenuCommand('Show local statistics', () => {
      const stats = GM_getValue('sl_stats', {});
      const reports = GM_getValue('sl_fp_reports', []);
      log('local statistics:', JSON.stringify(stats));
      log(`false-positive reports stored: ${reports.length}`);
    });
    // Manual escape hatch: bypass.link requires an hCaptcha per request, so it
    // cannot join the automatic cascade -- this just hands the current URL to
    // the user for a one-off manual bypass there.
    GM_registerMenuCommand('Open in bypass.link (manual fallback)', () => {
      const url = location.href;
      try {
        if (typeof GM_setClipboard === 'function') GM_setClipboard(url);
      } catch {}
      if (typeof GM_openInTab === 'function') GM_openInTab('https://bypass.link/', { active: true });
      else PAGE.open('https://bypass.link/');
      log('current URL copied -- paste it on bypass.link and solve its captcha');
    });
  }

  function installEarlyHooks() {
    // Host-gated interception that must beat the page's first network
    // activity. Known-shortener hosts only, so the "quiet on normal pages"
    // promise stays intact; hooks are idempotent (guarded by PAGE flags).
    // Runs before the DOMContentLoaded wait because lootlabs/bstlar/lootlink
    // open their WebSocket/XHR/fetch traffic as soon as their scripts run.
    if (LOOTLABS_HOST.test(location.host)) installLootlabsWsHook();
    else if (BSTLAR_HOST.test(location.host)) installBstlarXhrHook();
    else if (LOOTLINK_HOST.test(location.host)) installLootLinkFetchCapture();
    // AdLinkFly (urlike.net etc): early XHR returns Bad Request if fired
    // before the server-side countdown; some templates surface that as
    // alert("Bad Request") behind a blocking modal. Suppress that noise
    // early so the countdown can finish.
    if (ADLINKFLY_HOSTS.test(location.host) && !PAGE.__slAlertPatched) {
      PAGE.__slAlertPatched = true;
      const orig = PAGE.alert;
      PAGE.alert = function (msg) {
        if (typeof msg === 'string' && /bad request/i.test(msg)) return;
        return orig.apply(this, arguments);
      };
    }
  }

  // --- local telemetry ----------------------------------------------------
  // Everything stays on-device (GM storage): per-rule outcome counts and the
  // false-positive reports filed from the menu. Nothing is ever sent anywhere.
  // Stats are buffered and flushed once per main() run instead of a
  // read/modify/write of the whole object for every rule evaluated.
  const pendingStats = {};

  function bumpStat(name, field) {
    pendingStats[name] = pendingStats[name] || { ok: 0, fail: 0 };
    pendingStats[name][field] += 1;
  }

  function flushStats() {
    const names = Object.keys(pendingStats);
    if (!names.length) return;
    try {
      const stats = GM_getValue('sl_stats', {});
      stats.rules = stats.rules || {};
      for (const name of names) {
        const rule = (stats.rules[name] = stats.rules[name] || { ok: 0, fail: 0 });
        rule.ok += pendingStats[name].ok;
        rule.fail += pendingStats[name].fail;
      }
      GM_setValue('sl_stats', stats);
      for (const name of names) delete pendingStats[name];
    } catch {}
  }

  function reportFalsePositive() {
    const report = {
      at: new Date().toISOString(),
      host: location.host,
      url: location.href,
      rule: TRACE.rule,
      detected: TRACE.detected,
      candidates: TRACE.candidates,
      refusals: TRACE.refusals,
    };
    try {
      const reports = GM_getValue('sl_fp_reports', []);
      reports.push(report);
      GM_setValue('sl_fp_reports', reports.slice(-200));
    } catch {}
    log('false positive report stored:', JSON.stringify(report));
    return report;
  }

  async function main() {
    const t0 = nowMs();
    try {
      if (PAGE.self !== PAGE.top) return;
      registerMenu();
      TRACE.host = location.host;
      if (excluded() || disabled()) return;
      installEarlyHooks();
      // This overlay sits above the captcha and blocks Continue; DOM removal
      // is safe even while the Turnstile widget has the hooks in quiet mode.
      if (SRNKY_HOST.test(location.host)) removeAdblockBanners();
      // Early generic capture for known shortener hosts: many pages fire their
      // resolving request before DOMContentLoaded, which the late rule-loop
      // install would miss entirely. The hook is idempotent and only stores
      // candidates -- the rule loop still decides whether to act on them.
      // Skip on a challenge/captcha page so we never wrap the request layer that
      // the widget (e.g. Turnstile) relies on.
      if (knownShortener() && !cloudflareChallenging()) installNetworkDestCapture();

      // Cloudflare challenge interstitial: never interfere -- let it run so the
      // user can solve it and the real page loads afterward.
      if (document.readyState === 'loading') {
        await new Promise((resolve) => {
          if (document.readyState !== 'loading') return resolve();
          PAGE.addEventListener('DOMContentLoaded', resolve, { once: true });
          // Guard against the event having already fired (race in synthetic
          // test contexts where setDocumentContent resolves before we attach).
          setTimeout(resolve, 0);
        });
      }
      // Hoisted: the challenge branch below treats the delegation landing
      // (bypass.tools) differently from real shortener pages.
      const delegatedHost = /^bypass\.tools$/.test(location.host);
      if (interstitialChallenging()) {
        enterChallengeStandby('interstitial');
        watchForChallenge();
        return;
      }
      if (cloudflareChallenging()) {
        // Widget-only challenge (e.g. a Turnstile/captcha script sitting in
        // <head> at document-start). On the delegation landing its only job --
        // service-last-resort sleeps and navigates -- never touches the widget,
        // so quiet mode (hooks off, navigation allowed) is enough to let the
        // cascade continue. Everywhere else, stand by fully.
        if (delegatedHost) {
          quietEnvironmentHooks();
        } else {
          enterChallengeStandby('widget');
          watchForChallenge();
          return;
        }
      }

      if (excluded() || disabled()) return;

      if (hasPasswordField()) {
        log('password field present -- leaving the page untouched');
        return;
      }

      const shortish = looksLikeShortlink();
      // Delegation landing pages carry their own rules (service-last-resort on
      // bypass.tools) that must run even though the page itself is not a
      // shortener -- otherwise the cascade dies at its second level.
      const delegated = delegatedHost;
      const taskWall = shortish && looksLikeTaskWall();
      const knownShort = knownShortener();
      const media = knownMediaHost();
      // Paste hosts are not shorteners, but own a dedicated rule
      // (paste-extract) that must run on their pages.
      const pasteHost = PASTE_HOSTS.test(location.host);

      if (!shortish && !delegated && !knownShort && !media && !pasteHost) {
        log('not a shortlink page -- leaving the page untouched');
        return;
      }

      if (taskWall) {
        log('engagement task-wall detected: stepping back, complete the steps manually');
        enableInteractions();
        return;
      }

      // Live challenge watchdog, only where the script actually acts: a
      // challenge showing up later must silence the hooks already installed
      // (and stop goto()/rules) without costing normal pages an observer.
      if (shortish || knownShort || media || delegated || pasteHost) watchForChallenge();

      // Re-check: a challenge widget may have been injected while waiting for
      // DOMContentLoaded. Installing the timer boost / focus spoof underneath
      // Turnstile corrupts its bot telemetry and wedges it on "Verify you are
      // human", so never install environment hooks under a challenge.
      syncChallengeState();
      if (!cfStandby && !cfQuiet && (shortish || knownShort || media)) {
        prepareBoost();
        enableBoost();
        blockPopups();
        restoreFocus();
        removeAdblockBanners();
        enableInteractions();
      }
      // Rules run in declaration order; the first rule whose run() returns truthy
      // wins and stops the loop (see GENERIC_RULES). A rule with a long timeout
      // (e.g. captcha-manual waits up to 60s) blocks every later rule until it
      // resolves -- keep fast/early rules before slow ones when ordering matters.
      for (const rule of GENERIC_RULES) {
        if (cfStandby) {
          log('cloudflare stand-by active -- stopping the rule loop');
          break;
        }
        if (disabled()) break;
        let shouldRun = false;
        try {
          shouldRun = rule.when();
        } catch (error) {
          log(`rule ${rule.name}: when error:`, error.message);
        }
        if (!shouldRun) continue;
        if (rule.name === 'network-capture') installNetworkDestCapture();
        TRACE.rule = rule.name;
        try {
          const acted = await rule.run();
          log(`rule ${rule.name}: ${acted ? 'acted' : 'no action'}`);
          bumpStat(rule.name, acted ? 'ok' : 'fail');
          if (acted) {
            log('[SKIPPER] decision trace:', JSON.stringify(TRACE));
            return;
          }
        } catch (error) {
          log(`rule ${rule.name}: run error:`, error.message);
        }
      }
      log('[SKIPPER] decision trace:', JSON.stringify(TRACE));
    } finally {
      TRACE.durationMs = Math.round((nowMs() - t0) * 100) / 100;
      flushStats();
      log('main() took', TRACE.durationMs, 'ms');
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      isPlausibleUrl,
      readGlobal,
      validateDestination,
      resolverSafeUrl,
      hasPasswordField,
      decodeMaybe,
      extractDestFromParams,
      sameAsCurrent,
      cloudflareChallenging,
      captchaPresent,
      looksLikeShortlink,
      looksLikeTaskWall,
      knownShortener,
      knownMediaHost,
      goto,
      handleWpContentLock,
      handleLinkvertiseEasy,
      handleAdLinkFly,
      handleBypassCity,
      BYPASS_SERVICE_URL,
      handleServiceLastResort,
      resolveLootlabsViaApi,
      installEarlyHooks,
      genericGate,
      findExternalExit,
      installNetworkDestCapture,
      handleNetworkCapture,
      runSingleExternalLink,
      resolveExternal,
      handleExternalService,
      solveMathCaptcha,
      handlePasteExtract,
      reportFalsePositive,
      handleImageHost,
      handleFileHost,
      handleKatfile,
      handleCuturl,
      KATFILE_HOST,
      FILE_HOSTS,
      GENERIC_RULES,
      SRNKY_HOST,
      EXE_URLS_HOST,
      SL_PRIMARY_HOST,
      SAFEFILEKU_HOST,
      handleImagetwistFamily,
      handleFastpic,
      handleImgtraffic,
      handleImgair,
      handleOuo,
      handleAdFoc,
      handleCloseInterstitial,
      handleRekonise,
      handleMboost,
      handleLootLinkLocal,
      handleLootReward,
      decodeLootRewardCc,
      handleLootlabs,
      handleAylink,
      handleBcVc,
      handleSkipButtonDest,
      handleBstlar,
      handleTokenLink,
      handleGooSt,
      handle1ink,
      handleCpmlink,
      handleThinfi,
      handleKimochi,
      handleA2zapk,
      handleBlogmado,
      handleMangalist,
      handleLinegee,
      handleImagetwistNetlify,
      handleUrlgalleries,
      handleHenTay,
      handleWpsafeAnchor,
      handleTribuntekno,
      handleCuttty,
      handleFir3,
      handleGplinks,
      handleIcutlink,
      handleTurkdown,
      handleTutwuri,
      handleExeoApp,
      handleExeUrls,
      handleLnk2,
      handleSpaste,
      handleF95zone,
      handleRlu,
      handleAdshnk,
      handleSimilarsites,
      handleSimpcity,
      handleLolinez,
      handleUrlcash,
      handleGoLinkify,
      handleNetworkLoop,
      handleGetClick2,
      handleForumdinheiro,
      handleAiiSh,
      handleSrnky,
      handleSlPrimary,
      handleSafefileku,
      handleApkadmin,
      handleAvnsgames,
      handleBitly,
      handleBlogAdlinkClick,
      handleDatanodes,
      handleEnMrproblogger,
      handleFilekeeper,
      handleFuckingFast,
      handleHorrorpay,
      handleFileUploadOrg,
      handleUpfilesgo,
      handleGeekgrove,
      handleDevuploads,
      handlePndk,
      handleUp4Ever,
      handleIntercelestial,
      handleSetcForm,
      handlePahePlus,
      handleFclc,
      handleThemezon,
      handleCloudUnblockedGames,
      handleCloudfam,
      handleFilespayouts,
      handleInshorturlIn,
      handleMahitimanch,
      handleShrinkmeClick,
      handleToolkitInshorturl,
      handleUiilInk,
      handleVexfile,
      handleZdrive,
      handleAknewz,
      handleAradmag,
      handleFinanceHost,
      handleJobzhub,
      handleLnbz,
      handleNerventualken,
      handleSafelinkearn,
      handleSpeedyLinks,
      handleToolskitpro,
      handleXut,
      clickSelectorWhen,
      openSelectorHref,
      queryShadowDeep,
      handleZafree,
      handleInvisibleCaptcha,
      handleGoLinkForm,
      handleWpSafeLink,
      handleBoostInk,
      handleButtons,
      handleManualCaptcha,
      enableInteractions,
      removeAdblockBanners,
      cleanupInteractions,
      bumpStat,
      flushStats,
      trace: TRACE,
      main,
      standbyState,
      enterChallengeStandby,
      quietEnvironmentHooks,
      watchForChallenge,
      syncChallengeState,
      prepareBoost,
      enableBoost,
      disableBoost,
      blockPopups,
      disablePopups,
      restoreFocus,
      disableFocusLock,
      disableNetCapture,
      interstitialChallenging,
      turnstilePresent,
    };
  }

  if (typeof module === 'undefined') {
    main();
  }
})();
