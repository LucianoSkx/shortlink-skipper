## 1.14.24 — 2026-12-12

### Fixed
- **External delegation loop:** when bypass.tools/adbypass bounced back to the original shortener, `handleExternalService()` delegated again forever (the `goto()` hop history lives in per-origin `sessionStorage`, so the cycle guard never saw the full cross-origin loop). Delegations are now recorded in GM storage per cascade stage (10 min window); a bounce-back stands by instead of re-delegating. The legitimate `bypass.tools -> adbypass.org` hop still happens exactly once.
- **boost.ink ad rotation:** embedded payloads pointing back to `boost.ink`/`bst.gg` (campaign codes of the same network) are now rejected by `validateDestination()` as `same-network shortlink as destination` instead of ping-ponging between two campaign codes until the tab errored.
- **Resolver privacy:** URLs sent to trw.lat, bypass.tools, adbypass.org, bypass.city and the lootlabs API now have credential-like query params (`token`, `api_key`, `auth`, `password`, `email`, ...) stripped by `resolverSafeUrl()` before they leave the browser.
- **Password pages:** `main()` now leaves any page with a password field completely untouched (no boost, capture or rules), so a false-positive gate can never install hooks around a login/checkout form.
- **Task-wall check cost:** `looksLikeTaskWall()` memoizes its result on the same signature as the shortish cache instead of serializing `outerHTML` on every call.

## 1.14.23 — 2026-12-01

### Fixed
- **`l.urlike.net` still `Bad Request` after countdown:** `POST /links/go` requires `X-Requested-With: XMLHttpRequest` (jQuery `$.ajax` sets it); without it the server returns `{"status":"error","message":"Bad Request."}` even after the 5s wait. `postForm()` now sends that header so `l.urlike.net/T3rdb9` → `mediafire.com/file/ezolosrezarniz5` without the alert/modal.

## 1.14.22 — 2026-12-01

### Fixed
- **`l.urlike.net` `Bad Request` alert blocking the page:** `handleAdLinkFly()` fired `POST /links/go` immediately after finding `ad_form_data`, but the server enforces the real countdown (`counter_value=5s`) and returns `{"status":"error","message":"Bad Request"}` shown as `alert("Bad Request")` behind a modal (screenshot). The handler now waits out the countdown before the first POST, `installEarlyHooks()` suppresses that alert early, and `prepareBoost()` no longer accelerates AdLinkFly hosts.

## 1.14.21 — 2026-12-01

### Fixed
- **Support `l.urlike.net` (AdLinkFly):** generic AdLinkFly flow (`form#go-link` + `ad_form_data`, 5s timer validated server-side). Added to `ADLINKFLY_HOSTS`.

## 1.14.20 — 2026-11-29

### Fixed
- **Avoid layout thrashing in `findByText()`:** pre-filter candidate elements by text before calling `visible()` (`getComputedStyle` / `getBoundingClientRect`), cutting style/layout reads during `looksLikeShortlink()` on ordinary pages.
- **Scoped math captcha parsing:** `solveMathCaptcha()` now checks the captcha container before falling back to `body.innerText` and skips ISO dates (`YYYY-MM-DD`) and screen resolutions (`1920x1080`).
- **Disabled control checks:** `visible()`, `handleGoLinkForm()`, and `handleManualCaptcha()` now reject elements with `.disabled` class or `aria-disabled="true"` in addition to `[disabled]`.
- **AdLinkFly & token-link `#` anchor guard:** `handleAdLinkFly()` and `handleTokenLink()` ignore `a.get-link` hrefs pointing to the current page (such as `#`) instead of aborting their retry/wait loop.
- **Safe overlay stripping on image hosts:** `handleImageHost()` checks `link[rel="image_src"]` first and skips removing overlay elements that wrap the main image or direct link.
- **Shadow DOM element cap:** `queryShadowDeep()` now tracks visited elements in a shared counter so `SHADOW_DEEP_MAX_ELEMENTS` is enforced across the full traversal.
- **Unified destination validation & XHR hook lifecycle:** `handleBypassCity()`, `handlePasteExtract()`, `recordNetworkCandidate()`, `handleRekonise()`, and `isInfraHost()` share centralized `validateDestination()` / `isExternalDestination()` checks; `installNetworkDestCapture()` no longer wraps `XMLHttpRequest.prototype.open` unnecessarily, and `disableNetCapture()` resets `PAGE.__slNetCapturing`.
- **Solved-response detection:** `captchaSolved()` now recognizes non-empty Turnstile/reCAPTCHA/hCaptcha response inputs even when the widget API is unavailable.

### Changed
- Consolidated 50 single-selector and multi-stage port handlers via `hostClickHandler`, `hostOpenHandler`, and `hostStageHandler` while preserving all rule order and exports; normalized `handleServiceLastResort()` logs to English.

## 1.14.19 — 2026-11-28

### Fixed
- **Sweep the `srnky.com` adblock modal before Cloudflare standby.** `main()` returned early on the challenge widget before the sweeper was installed, so the overlay stayed on top of Continue. The sweeper is now installed right after the early hooks and no longer pauses on `cfStandby`.

## 1.14.18 — 2026-11-28

### Fixed
- **The full `srnky.com` anti-adblock modal is swept.** Its instructions push the element past the old 600-character banner limit and the heading "Adblocker detected" was not in the match pattern.

## 1.14.17 — 2026-11-28

### Fixed
- **Anti-adblock modal on `srnky.com` is now swept even in Cloudflare quiet mode.** The generic banner sweeper was skipped whenever the Turnstile widget was present, leaving the "Adblocker detected" overlay over the Continue button.

## 1.14.16 — 2026-11-28

### Fixed
- **Watchdog now notices auto-solved captchas:** observes `value` changes on the Turnstile input and keeps a 60 s check, so the rule loop resumes and submits the landing form without waiting for the user to click Continue.

## 1.14.15 — 2026-11-28

### Fixed
- **Stand-by recovery when the widget stays in the DOM.** The watchdog now reloads once as soon as `captchaSolved()` is true, even if the Turnstile response input is still present, so the rule loop resumes after an auto-solved captcha.

## 1.14.14 — 2026-11-28

### Fixed
- **A solved captcha no longer counts as an active Cloudflare challenge.** The widget markup and response input stay in the DOM after solving, so `main()` kept entering stand-by and never reached the `srnky` rule. The chain now runs to the final destination by itself.

## 1.14.13 — 2026-11-28

### Fixed
- **Full stand-by no longer triggers on the Turnstile widget API script.** The live `srnky.com` page keeps `challenges.cloudflare.com/turnstile/v0/api.js` after the captcha is solved, so the rule loop stayed blocked forever. Only `challenge-platform` / `cf-assets` scripts mark an interstitial now; the widget alone keeps quiet mode, letting `srnky` submit and finish the chain.

## 1.14.12 — 2026-11-28

### Fixed
- **Live test with an auto-solved captcha:** the landing page can use reCAPTCHA (`g-recaptcha-response`) instead of Turnstile, and the Continue button is the reliable "solved" signal. `srnky` now submits when either token is present or the submit button is enabled, so the flow reaches the final destination on its own.

## 1.14.11 — 2026-11-28

### Fixed
- **Live test caught a gate miss:** the `srnky` rule never ran because `srnky.com` / `clksz.com` were absent from `knownShortener()`, so `main()` exited with "not a shortlink page" before the rule loop. Both hosts now open the shortener gate.

## 1.14.10 — 2026-11-28

### Fixed
- **Corrected `@namespace`** to `https://github.com/LucianoSkx` (the old value pointed at `github.com/luciano`).
- **`srnky.com` / `clksz.com`:** the rule ignored the shortlink landing page and only acted on `/r/<slug>/...`. Once the user solves Turnstile, the landing form is submitted directly (the Continue button rejects synthetic clicks), and the following stage uses the `ad_form_data` payload on `/links/go` to reach the destination without opening the ad.

### Tests
- Unit cases for the direct form submit, the unsolved-captcha stage, and the `/links/go` stage.

## 1.14.9 — 2026-11-27

### Fixed
- **Parked domains dropped** after a full host sweep: `4hi.in` (domain-owner notice), `acortalink.me` and `findi.pro` (both now show "This domain is for sale"). Their rules and gate entries are gone, along with the `acortalink` handler and test file.
- **`cuturl.cc` ate the destination of `1ink.cc` links.** The real flow is `1ink.cc/<slug>` → `cuturl.cc/goto.php?goto=<next stage>` → `1ink.cc/go.php` → destination, but `cuturl.cc` was not in the gate and no rule read its `?goto=` param. The script stood by and the browser stalled on the anti-bot interstitial. New dedicated rule jumps straight to `?goto=` (validated by `goto()`). **Confirmed on a real shortlink generated during this pass** (`1ink.cc/n9u` → `example.com/real-browser`).

## 1.14.8 — 2026-11-26

### Fixed
- `@exclude` header now matches the in-script `EXCLUDE_HOSTS` list: added `google.*` (all TLDs), `googlemail`, `youtube`, `youtube-nocookie`, `recaptcha`, `hcaptcha` and `cloudflare`. The script already refused them at runtime, but userscript managers were still injecting (and evaluating) it on those pages.
- **Upstream gap report under-reported our coverage.** A `(?:...)` group inside the gate regex made the tokenizer split at the `?`, drop the closing paren and discard the whole host alternation — 5 covered hosts (`anchoreth`, `javlibrary`, `kingofshrink`, `nmac.to`, `supercheats`) were reported as missing. Both the tokenizer and the group expander handle non-capturing groups now, and the gap is back to 60 image-only roots.
- `yasir252.com` is recorded as reviewed/out-of-scope: upstream targets a `download.*` subdomain that no longer resolves, and the root is a blog.

### Tests
- **Live harness bug:** the runner froze the first observed URL, so a `goto()` that happened after the first poll (e.g. a rule that sleeps before navigating) never matched. It now re-reads the mock href every tick and only lets a real frame navigation win.
- 12 more live cases for rules that only ran in unit tests: `mboost`, `adfoc`, `rekonise` (mocked unlock API), `katfile`, `linkvertise-easy`, `pndk`, `up-4ever`, `aradmag`, `external-service` (work.ink → bypass.tools), `service-last-resort` (→ adbypass.org), `url-destination` (`?url=`) and `adlinkfly` (`/links/go`, mocked). **122/122 pass.**
- `tests/meta.test.js` guards version drift (`@version` vs `package.json` vs `package-lock.json`), install URLs, rule-name uniqueness and `file-host` shadowing.
- `tests/upstream-gap.test.js` covers the host-token parser, including the `(?:...)` regression above.
- Live cases for the rules that were still unit-only: `loot-reward` (`?cc=` base64), `token-link` (input value), `skip-button-dest` (`/ad/locked` rewrite), `adlinkfly-captcha` on a gated host, `cloud-unblockedgames` stages, `ouo` form-submit loop, `aylink` (mocked `/get/tk` + `/links/go2`), `bcvc` (globals + `/ln.php`), `forumdinheiro` (mocked tRPC stage), `zafree` (coordinate form), `acortalink` (`#contador` click), `bstlar` (XHR hook completing a task) and `close-interstitial`. **136/136 pass.**

### Harness
- `live.js` now reports `PAGE_CLOSED` when a rule closes the tab, instead of polling until the hard timeout.
- Mock routes accept `{ "__text": "..." }` to serve a raw body, which `bstlar` needs (it reads a bare URL, not JSON).

### CI
- `Live harness` now also runs on PRs touching the userscript or `test-live/**`.
- Monthly upstream job only opens an issue when the `link`/`file` gap is non-zero.

## 1.14.7 — 2026-11-26

### Added
- **Unlocker hosts from the F.E.A.R. reference list:** `work-direct.ink` (work.ink alias), `link-unlock.com` and `lockr.to` now route through `external-service` (trw.lat API → bypass.tools). F.E.A.R. consumes the same trw.lat backend this script already uses; its task auto-completion was **not** ported because this project deliberately leaves engagement walls to the user.

### Fixed
- **Rule order:** `cloudfam` and `upfilesgo` now run before `file-host`. Both hosts are also in `FILE_HOSTS`, and `file-host` waits 20 s for a download control before yielding — the dedicated rule was delayed by that entire wait on every page.
- `lockr.to` joins the `lockr.so`/`lockr.net` gate entries.

### Tests
- Live harness grew from 75 to **110 cases** (35 host-gated rules that had no browser coverage: aii.sh, apkadmin, avnsgames, bit.ly, blog.adlink.click, datanodes, filespayouts, filekeeper, fuckingfast, horrorpay, cloudfam, inshorturl, mahitimanch, shrinkme.click, toolkit.inshorturl, uiil.ink, vexfile, zdrive, aknewz, jobzhub, lnbz, nerventualken, safelinkearn, speedy-links, toolskitpro, xut, fc-lc, themezon, intercelestial, pahe.plus, devuploads, upfilesgo, file-upload.org, finance host, mrproblogger). **110/110 pass.**

## 1.14.6 — 2026-11-25

### Fixed
- **DNS sweep of every host in the lists.** 18 entries no longer resolve on Cloudflare, Google or Quad9, so they can never be visited — but they stay in the gate and would auto-click a stranger's page if the domain is re-registered. Removed:
  - Gate: `1link.club` (repurposed into the NXBrew blog — no shortener paths), `download.yasir252.com`, `cety.app`, `coinclix.co`, `doaipomer.com`, `lnkparts.com`, `zunsoach.com`, `usfinf.net`, `xervoo.net`, `jrlinks.in`, `rocklinks.in`, `booo.st`, `exe-links.com`, `exego.app`.
  - Rules/other lists: `ak.sv` and `jioupload.icu` (file hosts), `earnmm.com` and `cutwin.co` (adlinkfly family), `r.work.ink` (bypass-service URL).
- `coinclix` and `yasir252` rules deleted with their hosts; `skip-button-dest` now matches only `hurirk.net`, `close-interstitial` only `ppcnt.net`.

### Tests
- 361 unit tests pass; live cases trimmed to the hosts that still exist (75 cases).

## 1.14.5 — 2026-11-25

### Fixed
- **Real-site check caught dead and over-broad hosts from 1.14.2:**
  - `cutlink.net` is parked (redirects to hugedomains), `cuttlinks.com` has no DNS record and `cutnet.net` lands on a domain-sale `/lander`. All three were dropped from the `cuttty` family and the gate.
  - `srnky.com` and `clksz.com` now serve a general health blog at the root; only `/r/<slug>/...` is a shortlink. They left `EXTRA_SHORTENER_HOSTS` and the rule checks the path (same pattern as `spaste`), so a blog page is never touched.

### Tests
- Unit tests assert the retired cut-link hosts are ignored and the srnky/clksz root does not act.
- Live cases path-scoped to `/r/`; `cutlink-1` removed (76 cases).

## 1.14.4 — 2026-11-25

### Fixed
- **`simpcity.cr` gets a dedicated rule.** Relying on `url-destination` was not enough: that rule only runs when the page looks like a shortlink, so a bare `/redirect?to=` page could be skipped. The new rule decodes the base64 `?to=` directly.

### Tests
- Live harness now covers the 1.14.2/1.14.3 hosts (srnky, clksz, exe.io, cutlink, sl-primary, safefileku, simpcity, ashnk): **77/77 cases pass** in a real browser.
- `package-lock.json` synced to the current version.

## 1.14.3 — 2026-11-25

### Added
- `exe.io` joins the `exe-urls` rule (same staged `#submit-button` flow), closing the last adsbypasser `link` gap.

### Notes
- The remaining upstream gap is image hosts, nearly all adult (out per maintainer decision) or general-purpose (giphy, tenor, prnt.sc, imgflip) where auto-clicking would cause false positives.

## 1.14.2 — 2026-11-25

### Added
- **adsbypasser variants:** `ashnk.com` and `shrink-service.it` join the `adshnk` rule; `simpcity.cr` joins the gate so its base64 `?to=` resolves through `url-destination`.
- **Pahe-family hosts** (flow reimplemented from andradeatdev/auto-continue-shortlinks, GPL-3.0, no code copied):
  - `srnky.com`, `clksz.com` — click the primary/secondary button.
  - `exe-urls.com`, `exego.app`, `exnion.com` — staged `#submit-button`.
  - `cutlink.net`, `cutnet.net`, `cuttlinks.com`, `cety.app` — join the `cuttty` rule.
  - `textfrog.com`, `eduify.app`, `gamescrate.app` — click `#sl-primary` or `.get-link`.
  - `safefileku.com` — file host, click the submit control after the timer.

### Tests
- Happy path and gate assertion per new host.

## 1.14.1 — 2026-11-24

### Fixed
- **Denylist bypass with an explicit port:** `validateDestination()` used `URL.host` (with port), so `youtube.com:444` and `trustpilot.com:99` passed as destinations. It now uses `hostname`.
- **`katfile` blind click:** the rule left `a#dlink` to `file-host` and only clicks visible controls, instead of stopping the cascade on any `.btn.btn-default`.
- **Dead `fastpic` fallback:** the `pp0src` regex was a character class and never matched the real inline assignment.
- **Loot waits bounded:** local decode no longer holds the `external-service` fallback for up to 210s (30s+180s) or 53s (8s+45s).
- **Hook cleanup:** LootLabs' WebSocket hook and acortalink's `message` listener / `MutationObserver` are now restored after use or after 5 minutes.

### Docs
- Dropped the stale rule count and the duplicated `setc-form` row from the README rule table.

## 1.14.0 — 2026-11-19

### Added
- **Domain variants** of families that already had rules, taken from the upstream
  gap report (`npm run test:live` → `test-live/upstream-gap.js`):
  - `cuty.io` (same `#submit-button` flow as `cuttty.com`)
  - `a2zapk.dev` (same `#dlbtn li a`)
  - `gplinks.com` (same `.get-link`)
  - `katfile.co`, `katfile.com` — new `katfile` rule: its control is
    `.btn.btn-default`, which the generic `file-host` selector list misses
  - `sfile.co` (AdLinkFly family, next to `sfile.mobi`)
  - `2i.cz`, `2i.sk` (Chevereto — handled by the `image-host` fast path)
  - `pixsera.net` (imgair inline-script technique)
  - `3xpla.net`, `3xplanet.net`, `3xplanet.xyz` (next to `3xplanet.com`)

### Tests
- One happy path per variant plus a gate assertion per host, so a host dropped
  from either the handler regex or the gate list fails the suite.

## 1.13.18 — 2026-11-19

### Added
- **`loot-reward` rule:** decodes the `?cc=` payload (base64url JSON with a `link`
  field, sometimes wrapped in a second base64 layer) into the destination, fully
  local — no resolver API, no page interaction. Technique from
  [nazarhktwitch/lootlabs-bypass](https://github.com/nazarhktwitch/lootlabs-bypass) (MIT).
- `loot-reward.com` added to the gate so the host reaches its rule.

## 1.13.17 — 2026-11-19

### Fixed
- **`skip-button-dest` era regra morta:** `hurirk.net`, `usfinf.net` e `xervoo.net`
  entraram em `EXTRA_SHORTENER_HOSTS` — sem isso o `main()` saía antes do loop a
  menos que a heurística pontuasse sozinha.
- **`handleAknewz` clicava `#scroll:not(.hidden)` duas vezes** (linha duplicada).

### Changed
- **Suíte de testes: 211s → 13s.** Os mocks passaram a cobrir a cadeia inteira de
  estágios; cada seletor ausente custava 9s de `waitFor`. O único tempo restante
  é o `sleep(5000)` real do `service-last-resort`.
- `handleOuo`, `handleAdFoc`, `handleLootlabs` e `handleSetcForm` exportados para
  o harness (antes nenhum teste conseguia alcançá-los).

## 1.13.16 — 2026-10-29

### Added
- **pahe file-upload hosts:** `www.file-upload.org`, `upfilesgo.com` as dedicated rules.

### Tests
- Unit tests for both new handlers.

## 1.13.15 — 2026-10-28

### Added
- **pahe coinclix/geekgrove flow ported** (button navigation, geekgrove `/link/process/` destination resolution, return-key handoff via GM storage).

### Tests
- Host-guard tests for both new handlers.

## 1.13.14 — 2026-10-28

### Added
- **Another pahe batch:** `devuploads`, `pndk` (invest.../crm.../go.fakta), `up-4ever` hosts as dedicated rules.

### Tests
- Unit tests for each new handler (happy path and host guard).

## 1.13.13 — 2026-10-28

### Added
- **~30 pahe.ink hosts ported** as dedicated rule families: aii.sh, apkadmin, avnsgames, bit.ly, blog.adlink.click, datanodes.to, en.mrproblogger.com, filekeeper.net, fuckingfast.co, horrorpay.online, cloud.unblockedgames.world, cloudfam.io, filespayouts.com, inshorturl.in, mahitimanch.in, shrinkme.click, toolkit.inshorturl.com, uiil.ink, vexfile.com, zdrive.to, aknewz.xyz, aradmag.online, finance host family, jobzhub.store, lnbz.la, nerventualken.com, safelinkearn.com, speedy-links.com, toolskitpro.net, xut.io, fc-lc.xyz/oii.io, themezon.net, intercelestial.com, pahe.plus. These hosts now run dedicated selectors and open the shortener gate.

### Tests
- Unit tests for every new handler (happy path and host guard).

# Changelog

## 1.13.12 — 2026-10-21

### Removed
- **`cutpaid.com` dropped from the shortener host list.** The domain is NXDOMAIN on the system resolver, Cloudflare DoH and Google DNS, and adsbypasser retired its rule.

## 1.13.11 — 2026-10-21

### Fixed
- **`katfile.vip` download link ignored.** The generic file-host rule looked for download text and a fixed set of ids, but the page exposes the file as `a[id="dlink"][href]`; the selector is now part of `findDownload`.

### Tests
- 1 new test for the `a#dlink` control.

## 1.13.10 — 2026-10-21

### Removed
- **`encurta` support removed** (`encurta.app`, `seulink.digital`, `monetiza.link`): the rule, its host-gate entries and the `sl_encurta_submit_*` session flag are gone. These hosts are no longer treated as shorteners, so no rule acts on them.

### Tests
- Dropped 6 unit tests and 2 live cases; the null-`documentElement` `main()` test now runs on `goo.st`.

## 1.13.9 — 2026-10-21

### Fixed
- **`readGlobal` left the serialized value on `<html>`.** The injected script writes `data-rg-<name>`; the attribute is now removed as soon as it is read instead of staying in the DOM.

### Tests
- 1 new test for the attribute cleanup.

## 1.13.8 — 2026-10-21

### Changed
- **Rule stats are buffered per run.** `bumpStat` accumulated a read/modify/write of the whole `sl_stats` object for every rule evaluated; the counts are now collected in memory and written once in `main()`'s `finally`.

### Tests
- 1 new test for the buffered stats (one write per flush, empty flush is a no-op).

## 1.13.7 — 2026-10-21

### Changed
- **Cheaper shortlink detection.** The cache signature no longer reads `innerText` (forces layout) or `innerHTML` (serializes the body) on every rule probe; it uses text length plus element count, preferring `textContent`.
- **`enableInteractions()` is idempotent.** Capture listeners are installed once and reused across calls instead of leaking a new anonymous listener per invocation.
- **`removeAdblockBanners()` is bounded.** One observer per page, capped at 30 sweeps and disconnected afterwards; the layout-forcing reads now run only for small text candidates instead of every `div`/`section` on each mutation.

### Tests
- 4 new tests: no `innerHTML` read in the cache signature, cache invalidation, single listener registration, single observer and banner sweep.

## 1.13.6 — 2026-10-21

### Fixed
- **Legitimate destinations refused by a substring `INFRA_HOST`.** The regex had no label boundary, so `x.com` matched `netflix.com`, `dropbox.com` and `box.com` (and `t.me` matched any host ending that way), and `goto()` refused the destination. Each token now matches a whole label (`(^|\.)token(\.|$)`) through `isInfraHost()`.
- **The 5-minute hook timers kept the suite alive.** `installLootLinkFetchCapture` and `installBstlarXhrHook` scheduled the restore without `unref()`, making local `npm test` (and the Validate job) take ~5m30s. The restore timer is now unref'd where the runtime supports it.
- **Dead rules from an incomplete gate.** `croea.com`, `imgouhmde.sbs` and `imgouskel.sbs` were missing from `IMAGE_HOSTS`; `doaipomer.com`, `ppcnt.net`, `lnkparts.com` and `zunsoach.com` were missing from `EXTRA_SHORTENER_HOSTS`. The former never reached their handlers and `close-interstitial` never ran.
- **Host boundary in `BCVC_HOST` and `CLOSE_INTERSTITIAL_HOST`.** `notbcvcgo.xyz` and `notdoaipomer.com` matched by bare suffix; both now require `(^|\.)` and `$`.

### Changed
- **Media gate no longer includes general-purpose gallery homes.** `giphy.com`, `tenor.com`, `imgflip.com` and `prnt.sc` left `IMAGE_HOSTS`: on a normal page of those sites `image-host` followed `og:image` and navigated to the raw file (same class as the `spaste.com` incident).

### Docs
- README: rule count (74) and the `paste-extract` row; the "captchas never solved" claim now separates interactive widgets from template challenges solved locally. AGENTS.md aligned, plus a note that every handler host must also be in a gate list.

## 1.13.5 — 2026-10-13

### Fixed
- **Infinite reload loop on `encurta.app`'s first phase.** The `encurta` rule clicked `form#form-continue`, which POSTs back to the very same URL (`action="/lp1" method="post"`). The server returned the same page, the rule fired again on every load, and the tab reloaded dozens of times without ever reaching the captcha stage. Confirmed with a CDP probe: 3+ reloads of `/lp1` in 12s with the userscript, a single clean exit with the site alone.
  - The rule now leaves the page alone when it already exits through its own `meta http-equiv="refresh"` escape (checked after the form appears, so `<head>` is parsed) — the countdown is the site's job.
  - A form that re-posts the current path is submitted only once per path per tab session (`sl_encurta_submit_<path>` in `sessionStorage`).
  - Verified live: `https://dev.encurta.app/lp1` now makes zero script-initiated navigations and exits through the site's own meta refresh to the destination.

### Added
- 3 regression tests for `encurta` (meta-refresh escape, once-per-path self-post, existing host gate).

## 1.13.4 — 2026-10-12

### Added / Bump
- Versão final (`1.13.4`) — sincronização `@version` no header, `package.json` e `CHANGELOG.md`. Nenhuma alteração funcional; confirma que `main()` não morre no `document-start` (`interstitialChallenging`/`turnstilePresent`/`watchForChallenge` com guards) e que `paste-extract`/`encurta`/`forumdinheiro` estão ativas no site real (`dev.encurta.app/lp1`, `seulink.digital/cUXsL`).

## 1.13.3 — 2026-10-12

### Added
- **New rule `forumdinheiro`** (port of adsbypasser `link/forumdinheiro.com.js`, BSD): walks the tRPC `linkSession.nextStage` chain server-side with the session token — the server does not check the countdown. Covers `forumdinheiro.com`, `guis2.com`, `tarviral.com`, `umconto.com`. Bounded to 25 stages, navigation only via `goto()`.
- Closed the last non-adult gap from `upstream-gap.js` (4 link roots; the 61 remaining are all javball-family image hosts, excluded by maintainer decision).

## 1.13.2 — 2026-10-12

### Added
- **Two-tier timer boost**: pages without any captcha widget run countdowns at 60× (100ms–10min window, 10ms floor) instead of 15× — a 30s wait drops to ~0.5s. Pages with a widget keep the conservative 15× tier, and the watchdog drops the boost back to real time if a captcha is injected late (other hooks stay).

## 1.13.1 — 2026-10-11

### Fixed
- **`main()` morria no document-start real**: `interstitialChallenging()`, `looksLikeTaskWall()` e o observer de `removeAdblockBanners()` acessavam `document.documentElement` sem guarda — nulo antes do parser criar `<html>`. Qualquer exceção abortava o `main()` inteiro (só logava `main() took`), sem regras e sem recovery. Encontrado em teste real em `dev.encurta.app/lp1` via CDP (`addScriptToEvaluateOnNewDocument`): 4 runs, 0 regras. Em managers o race quase nunca dispara (injeção microssegundos depois), por isso os testes mock nunca pegaram. Guards `?.` + `try/catch`, 3 testes de regressão (falham sem o fix).
- `handleMboost` também blindado contra raiz nula.

## 1.13.0 — 2026-10-11

### Added
- **New rule `encurta`** (EncurtaNet family: `encurta.app`, `seulink.digital`, BR): submits `form#form-continue` POST. The visible "CLIQUE AQUI PARA CONTINUAR" / "CONTINUE LINK" anchors are ad decoys (minhab.io, ferramentaseo/meulink.ai) and are never touched; the captcha stage (`form#link-view`, `#invisibleCaptchaShortlink`) is left to `captcha-manual` / `adlinkfly-captcha` after you solve.
- Live case `encurta-1`; 5 unit tests (gate, submit sequence, stand-down, seulink).

## 1.12.4 — 2026-10-11

### Fixed
- **`paste-extract` era regra morta em produção**: `main()` saía cedo em hosts de paste (`pastebin.com` etc. não abrem nenhum gate) e o `when: genericGate` da regra também dava falso — os testes unitários passavam porque chamam o handler direto. Agora hosts `PASTE_HOSTS` abrem o gate por categoria própria (sem hooks de ambiente) e a regra usa `when` direto no host.
- **2 testes de regressão end-to-end** via `main()`: navega numa página de paste com URL, e não toca numa página de paste sem URL.

## 1.12.3 — 2026-10-01

### Fixed
- Bump de versão (`1.12.2` → `1.12.3`) — sincronização final.

## 1.12.2 — 2026-10-01

### Fixed
- **Delegation cascade no longer dies on bypass.tools** (found live on `linkvertise.com/329510/test-it-out/1`): the landing often carries a Turnstile/captcha marker in `<head>` at document-start, which put the script in full stand-by (navigation refused, no rules) on a fully usable page — stuck on "Bypass Failed" with no forward to adbypass.org. Widget-only challenges on the delegation host now switch to quiet mode and continue, so `service-last-resort` still fires; true interstitials still enter full stand-by everywhere.
- **Recovery when a challenge clears in place**: the load-time stand-by path now installs the challenge watchdog, and if the markers disappear without navigation the page reloads once (session-guarded) so `main()` runs fresh instead of staying dead.
- **4 new regression tests** (`tests/standby.test.js`): watchdog on load-time stand-by, reload-once recovery (plus guard), widget stand-by on shorteners, quiet + `service-last-resort` forward on bypass.tools.

## 1.12.1 — 2026-10-01

### Fixed
- **Cloudflare "Verify you are human" no longer wedges**: the Turnstile detector only knew the old `.cf-turnstile` markup, so on modern challenge pages the script installed the 15x timer boost and the focus spoof (`document.hidden`/`visibilityState`/`hasFocus`) underneath the widget — corrupting its bot telemetry and looping the checkbox forever. Now:
  - `turnstilePresent()` also matches `#cf-turnstile`, `input[name="cf-turnstile-response"]`, `iframe[src*="turnstile" | "challenge-platform"]` and `script[src*="challenge-platform"]`;
  - `interstitialChallenging()` also matches modern titles ("Verifying/Verify you are human", "Attention Required", "Checking your browser") and `#challenge-running` / `.cf-challenge` markers;
  - `main()` re-checks the challenge state right before installing environment hooks, so a widget injected during the DOMContentLoaded wait can no longer slip under them;
  - the late-challenge watchdog fires its first check at 300ms instead of 1000ms;
  - `captchaPresent()` sees Turnstile-only pages, so `captcha-manual` waits for your solve instead of missing it.
- **6 new regression tests** (`tests/standby.test.js`): modern Turnstile markers silence hooks, modern interstitial titles enter full stand-by, `main()` installs no hooks under a challenge, `captchaPresent()` sees the Turnstile global.

## 1.12.0 — 2026-09-30

### Added
- **14 indian shortlink networks**: softurl.in, shrinkme.io, droplink.co, lksfy.in, rocklinks.in, vplink.in, jrlinks.in, 4hi.in, linkshortify.in, shrinkforearn.in, indianshortner.com, dekhe.click, clk.wiki, clk.kim, clk.sh.
- **13 file hosters**: mega4upload.net, uploady.io, upfilesgo.com, upfiles.app, modsfire.com, dailyuploads.net, jioupload.link/.com/.icu, cloudfam.io, frdl.io, freedl.ink, fredl.ru, frdl.is, rapidgator.net.
- **`paste-extract` rule**: extracts URLs from paste sites (pastebin.com, rentry.co, pastelink.com, justpaste.it, paste.ee, hastebin.com, ghostbin.co, controlc.com, paste.org) and follows the first valid external destination.
- **Math captcha improvements**: sqrt(N) and division support.

### Fixed
- **CI failure**: removed non-ASCII character (÷) from math-captcha regex.

## 1.11.0 — 2026-09-30

### Added
- **`@connect` directives** for all external API domains (trw.lat, bypass.tools, adbypass.org, bypass.city, api.rekonise.com, bypass.link) — avoids userscript manager warnings.
- **Security considerations section** in README documenting `unsafeWindow` access, script injection for global reads, `fetch` with credentials, and hook restoration behavior.
- **Tests for `handleBoostInk`** (fast-path and fetch fallback) and **`handleLootLinkLocal`** host guard.

### Fixed
- **Hook restoration**: `handleAcortalink` now restores `PAGE.open` after 5s; `installBstlarXhrHook` restores `XMLHttpRequest.prototype.open` after 5min; `installLootLinkFetchCapture` restores `window.fetch` after 5min — prevents hook leakage across navigations.
- **`handleSimilarsites` uses HTTPS-first** instead of HTTP fallback for bare destinations.
- **`queryShadowDeep` bounded** — max depth 10 and max 5000 elements to prevent excessive traversal on pages with many shadow roots.
- **`handleZafree` validates success** — waits for a destination link after submit instead of blindly returning true.
- **`handleRekonise` uses `data.link`** directly instead of regex over stringified JSON — more robust against non-URL fields.
- **Named constants** for magic numbers: `MAX_HOPS`, `BOOST_FACTOR`, `BOOST_MIN_DELAY`, `BOOST_MAX_DELAY`, `BOOST_FLOOR_MS`, `NET_CAPTURE_MAX_LENGTH`, `SHADOW_DEEP_MAX_DEPTH`, `SHADOW_DEEP_MAX_ELEMENTS`.

## 1.10.14 — 2026-09-26

### Added
- **4 dedicated media-host rules**: `imagetwist-family` (`img.pic`), `fastpic` (fullview → `#imglink`/`#imga` → script), `imgtraffic` (path rewrite to direct jpeg), `imgair` (`imgbg.src` from inline scripts). Runs before the generic `image-host` fallback.
- **16 new unit tests** (`tests/media-selectors.test.js`) + **8 live cases** (`media` family): 57 total live.

## 1.10.13 — 2026-09-26

### Added
- **33 ported site rules** (techniques from adsbypasser, reimplemented as native rules with bounded `waitFor` instead of blind sleeps): `goo-st`, `1ink`, `cpmlink`, `thinfi`, `kimochi`, `a2zapk`, `blogmado`, `mangalist`, `linegee`, `yasir252`, `imagetwist-netlify`, `urlgalleries`, `hen-tay`, `wpsafe-anchor`, `tribuntekno`, `cuttty`, `fir3`, `gplinks`, `icutlink`, `turkdown`, `tutwuri`, `exeo-app`, `lnk2`, `spaste`, `f95zone`, `rlu-preview`, `adshnk`, `similarsites`, `lolinez`, `urlcash`, `go-linkify`, `network-loop`, `get-click2`.
- **`url-destination` learns new shapes**: `v` and `oldurl` query params, `/ads/`, `/goto/`, `/o/` and `/site/` path segments.
- **`image-host` fast-path**: follows `link[rel="image_src"]` (Chevereto family) plus 36 new image hosts; **`file-host`** gains `gofile.download` and more download-button selectors.
- **`boost-ink` fast-path**: reads the base64 destination from `body[result]` before fetching.
- **New primitives**: `queryShadowDeep` (shadow-DOM traversal), page-global reads for destinations (`urlcash`), disabled-button enabling (`get-click2`).
- **71 new unit tests** (`tests/ports.test.js`); `spaste.com` deliberately stays out of the known-host gate (pastebin home false positives) — its `/site/` rule still runs.

## 1.10.12 — 2026-09-25

### Fixed
- **Cloudflare challenges are no longer disturbed after page load**: the stand-by check only ran once at DOMContentLoaded, so a Turnstile widget (or interstitial markers) injected *later* kept running underneath the timer boost, focus lock, popup block and network capture — the interference users hit on Cloudflare captchas. A live watchdog (`watchForChallenge`, installed only on pages where the script actually acts) now reacts with two tiers:
  - **interstitial** (`cf-challenge-running`, "Just a moment...", `challenges.cloudflare.com`) => full stand-by: `goto()` refuses navigation, the rule loop stops, and every hook is uninstalled — `setTimeout`/`setInterval` wrappers, `window.open`, the focus lock (`document.hidden`/`visibilityState`/`hasFocus` overrides and the blur/visibility listeners) and the fetch/XHR capture are all restored to the originals;
  - **Turnstile widget** (`.cf-turnstile`, turnstile script, `window.turnstile`) => quiet mode: the same environment hooks are silenced so they cannot affect the widget, but rules already in flight (e.g. `captcha-manual`) keep working.
- **Hooks are now idempotent and uninstallable**: `prepareBoost`, `blockPopups`, `restoreFocus` and `installNetworkDestCapture` keep references to the originals, become no-ops under stand-by/quiet and can be rolled back (`disableBoost`/`disablePopups`/`disableFocusLock`/`disableNetCapture`).
- **Anti-adblock banner sweep no longer scans the DOM** while a challenge/turnstile is present.

### Added
- **5 regression tests** (`tests/standby.test.js`): both stand-by tiers, hook restoration, `goto()` refusal during the interstitial, no re-install under stand-by, and the "no MutationObserver on normal pages" guarantee kept intact (the watchdog only installs where the script acts).

## 1.10.11 — 2026-09-24

### Fixed
- **bcvc unhandled rejection**: the fire-and-forget `POST /ln.php` now carries a `.catch` — a network failure no longer leaks an unhandled promise rejection (covered by a dedicated regression test).
- **skip-button `/ad/locked` was dead code**: it built a relative path that `validateDestination` always refused; the target is now resolved against the current origin.
- **skip-button `dest` parsing**: extracted via `URL.searchParams` instead of `split('dest=')` + `decodeURIComponent` — trailing params (`&track=1`) no longer leak into the destination and malformed percent-encodings no longer throw `URIError`.
- **Stale comment**: rule-loop note said captcha-manual waits up to 120s; the actual budget is 60s.

### Added
- **37 new tests (74 → 111)** covering the 16 rules that had none: close-interstitial, rekonise, mboost, lootlink-local, aylink-family, bcvc, skip-button-dest, acortalink, bstlar, token-link, zafree-link-view, adlinkfly-captcha, go-link-form, wpsafelink, final-button, captcha-manual. The previously untested handlers are now exported through `module.exports` (test surface only).
- **Shared test harness** (`tests/helpers/harness.js`): the three copies of `load()`/`baseDoc()`/`makeLocation()` collapsed into one module (−346 duplicated lines).

### Performance
- **Full suite 30s → 6.7s**: `readGlobal` bails out immediately when script injection itself throws (retrying the same impossible DOM for 8s could never help); `runSingleExternalLink(settleMs = 4000)` and `handleButtons(deadlineMs = 15000, maxClicks = 6)` take optional parameters (defaults unchanged) so tests stop sleeping through production budgets.

## 1.10.10 — 2026-09-24

### Security
- **trw.lat is now fully keyless**: the external resolver calls `https://trw.lat/api/bypass?origin=shortlink-skipper&url=…` with no credentials (confirmed against trw.lat docs, which state bypass endpoints are public/keyless, and live responses that never return auth errors). The `trw_api_key` GM key and the **"trw.lat API key: set/not set"** menu command were removed — no key material exists in the script or in GM storage. On failure the cascade still delegates to bypass.tools. The key previously hardcoded in older releases should be rotated on trw.lat (manual, outside this repo).

## 1.10.9 — 2026-09-24

### Added
- **`TRACE.durationMs`**: `main()` measures itself with `performance.now()` (Date.now fallback) and records the duration on the decision trace — first data point for C1 hook-cost gates.
- **A3 regression suite**: popular non-shortlink fixtures (GitHub, Reddit, Wikipedia, Amazon) leave the page untouched; SPA late-hydration invalidates the shortish cache when the go-link form renders; engagement task wall is not bypassed and does not wrap timers; malformed/dangerous URLs refused by `goto` / `extractDestFromParams` / `handleLinkvertiseEasy` / `handleBypassCity`; no-API-key path makes zero network calls and still reaches bypass.tools.
- **C1 measurement**: quiet-page `main()` asserted < 50ms via `trace.durationMs`.

### Docs / CI / process
- **Privacy section in README**: documents every third-party endpoint that can receive the current page URL (`trw.lat`, `bypass.tools`, `adbypass.org`, `bypass.city`, `api.rekonise.com`, loot-link bookkeeping, manual `bypass.link`) and lists GM storage keys that never leave the device (`trw_api_key` included).
- **README accuracy**: rule count corrected to **34** and the table completed to match `GENERIC_RULES`; debug logs documented as **off by default**; live harness commands fixed (`run-all.js` / `live.js`, not the removed `cdp-client.js`); missing menu commands (false-positive report, local statistics, trw.lat API key) documented.
- **Release checklist**: manual live smoke (`npm run test:live`) required before bumping `@version`; CI cannot run CDP cases but now syntax-checks `test-live/*.js` so the harness cannot rot silently.
- **Branch flow**: `main` protected (PR + Validate required); `docs/AUDIT.md` updated so `dev` is fast-forwarded after each merge instead of drifting.
- **package-lock** synced to `1.10.9` (was stuck at `1.10.7`).

## 1.10.7-dev (branch `dev`, unreleased)

### Fixed
- **Early network capture** (`P0`): the generic fetch/XHR hook is now installed at `document-start` for known shortener hosts — many pages fire their resolving request before `DOMContentLoaded`, which the late rule-loop install missed entirely. Still gated: ordinary pages never get wrapped.
- **Slow rules no longer freeze the cascade** (`P0`): blocking budgets reduced — final-button 90s→15s, captcha-manual 120s→60s (human still gets a full minute), wpsafelink 60/90s→20/30s, adlinkfly retries 60s→30s, invisible-captcha click 60s→20s, token-link 120s→30s.

### Added
- **Local telemetry** (`sl_stats` in GM storage): per-rule outcome counts (ok/fail) written by the rule loop — shows exactly where investment pays off. Menu gains "Report false positive on this page" (stores host/url/rule/candidates/refusals locally, capped at 200) and "Show local statistics". Nothing leaves the device.
- **Ordinary-page guarantees locked by tests**: `main()` under 50ms on a normal page, zero MutationObserver instances, zero timer wrapping, no telemetry writes.
- **External resolver architecture** (`resolveExternal` + `externalResolvers`): the trw.lat API is now an inline resolver returning a candidate (`{url, source}`) instead of ad-hoc code inside the handler — new resolvers plug into the array without touching the engine. Timeout dropped 20s → 5s. A per-resolver **circuit breaker** (persisted via GM storage, survives the navigation cascade) opens after 10 consecutive failures and cools down for 5 minutes; delegation to bypass.tools remains as the navigation fallback.
- **Decision trace** (`TRACE`): structured record of the engine's decisions per page load — detection hits/score, winning rule, every navigation attempt with hop counter, and every refusal with reason. Dumped to console when verbose logging is on.
- **`validateDestination()`**: centralized destination validation inside `goto()`. Rejects non-http(s) protocols, excluded services, and infrastructure/tracking/social domains as *targets* — the exact class of the three live bugs (trustpilot, gmail, wordpress.org). Every current and future caller inherits the same bar; refusals carry a reason and land on the trace.
- **Debug logging now defaults OFF** (toggle remains in the userscript menu).

### Tests
- Destination validation matrix: plausible destinations accepted; dangerous protocols, junk and live-bug targets rejected with reasons.
- Trace assertions: host/detection/winning-rule/navigation recorded end-to-end.

## 1.10.5 — 2026-08-24

### Fixed
- **`stly.link` added** to `EXTRA_SHORTENER_HOSTS`: live testing showed the stfly network migrated domains (`stfly.xyz/69HJM` now redirects to `stly.link/69HJM`), leaving the new domain invisible to the gate.
- **`boost.ink` added to `knownShortener()`**: it owns a dedicated handler (`handleBoostInk`, embedded base64 payload) but the early gate dismissed its pages before the rule loop ever ran — live ouo.io chain confirmed the gap.

### Validated live (real shortlink URLs, CDP)
- `ouo.io/qAUuNG` (2019, alive): Cloudflare challenge respected → dedicated handler looped `#form-go` → chained to a boost.ink social task wall (correctly untouched).
- `cpmlink.net/rfOGAQ200`: gate opened, all fallbacks safely inert.
- `stfly.me/6HSlNqW`: dead link → 404, script correctly inert.

## 1.10.4 — 2026-08-24

### Fixed
- **Live bug (stfly.me)**: `single-external-link` followed the site's lone WordPress footer link (`wordpress.org`) as if it were a destination — same failure shape as spaste.com → gmail.com. Root fix instead of host whack-a-mole: `findExternalExit()` now refuses site roots entirely (bare `/` with no query string) — a homepage never carries a shortener's destination, so its lone external link is always footer noise. Shortlink-shaped URLs (`/abc123`, `?token=…`) still resolve normally.
- `wordpress` added to `INFRA_HOST`.

### Validated live (CDP)
- stfly.me home reproduced the bug on 1.10.3; guard verified by regression tests.

### Validated live (CDP, Violentmonkey 1.10.4)
- Image-host end-to-end: `pixhost.to/show/…` → direct image ✅
- Full shortlink chain with human captcha: `mirrored.to` → `lnk2.cc/0sj5u` → captcha solved manually → `/go/` phase → destination; timers boosted, popunders blocked, captcha never touched ✅
- `multiup.io` mirror page and `/download/…`: `file-host` clicked the download control, popunders blocked ✅
- Passive correctness on homes of imagetwist, postimages.org, pixhost.to, uploadhaven, lnk2.cc, mirrored.to ✅

## 1.10.3 — 2026-08-24

### Fixed
- **Live bug (spaste.com, second one)**: with the bypass-city fix in place, `single-external-link` then found a lone footer link to `gmail.com` and navigated to it — Gmail escaped every exclusion list (`(^|\.)google\.` does not match `gmail.com`). `EXCLUDE_HOSTS` now covers `gmail.com` and `googlemail.com`.
- **Root cause removed**: `spaste.com` dropped from `EXTRA_SHORTENER_HOSTS` — a pastebin home has no destination, and it produced both live false positives of this session (Trustpilot, Gmail). The generic gate must not open where nothing can be resolved.
- `findExternalExit` exported for testing; regression tests cover the lone-gmail case and confirm genuine single destinations still resolve.

## 1.10.2 — 2026-08-24

### Fixed
- **Live bug (spaste.com)**: the `bypass-city` fallback scraped the first external href from its response and followed a Trustpilot review link from the page footer as if it were the destination — navigating away from an unrelated page. The destination filter now also rejects social/review/funding hosts (`SOCIAL_HOST` + `trustpilot`, `patreon`, `ko-fi`, `buymeacoffee`, `opencollective`, `gumroad` added to `INFRA_HOST`), and prefers real destinations even when footer links come first.
- Regression tests: footer-only response must not navigate; real destination is picked when mixed with footer links.

### Validated live (CDP, Violentmonkey)
- Image-host rule end-to-end: `pixhost.to/show/…` → direct image on `img100.pixhost.to` ✅
- Passive behavior correct on homes of imagetwist, postimages.org, pixhost.to, uploadhaven ✅

## 1.10.1 — 2026-08-23

### Fixed
- **Media hosts were inert**: after isolating `IMAGE_HOSTS`/`FILE_HOSTS` out of `knownShortener()`, the early return in `main()` fired before the media gate was ever reached — dedicated `image-host`/`file-host` rules could no longer run on their own hosts. The gate now evaluates `knownMediaHost()` up front (evaluated once, reused by both checks).
- Added end-to-end tests: `main()` must drive a media host to its dedicated rule (imagetwist → direct image), and a failed image-host lookup must leave the page untouched instead of falling through to shortlink fallbacks.

## 1.10.0 — 2026-08-23

### Added — adsbypasser coverage absorption (BSD-2-Clause, credited)
- **Small shorteners** (~21 hosts): `1ink.cc`, `1link.club`, `a2zapk.io`, `adshnk.com`, `anchoreth.com`, `bcvc.ink`, `binbox.io`, `cpmlink.net`, `cutpaid.com`, `cuttty.com`, `exeo.app`, `fir3.net`, `gplinks.co`, `icutlink.com`, `kingofshrink.com`, `linkpoi.me`, `linkshrink.net`, `lnk2.cc`, `network-loop.com`, `thinfi.com`, `tutwuri.id` — absorbed via `EXTRA_SHORTENER_HOSTS`: the gate opens and the existing generic rules (network-capture, final-button, single-external-link) act. No per-site code.
- **Image hosters** (30 hosts: imgbb, imagetwist, pixhost.to, postimages.org, imagebam…) + new `image-host` rule — strips common overlays, then follows the direct image anchor or the main `<img>`/og:image.
- **File hosters** (10 hosts: uploadhaven, uploadrar, mirrored.to, multiup.io, katfile.vip, keeplinks.org…) + new `file-host` rule — waits up to 20s for the free-download control, clicks it or follows its href.
- Known-host pages now also receive the protection suite (timer boost, popup shield, focus lock) even when they show no structural markers.

### Design note
Instead of porting adsbypasser's ~97 handlers, their host lists were curated (platform giants like giphy/tenor/imgflip and out-of-scope blogs excluded) and absorbed into three lists plus two generic rules — keeping the engine small. Hard links and the API cascade remain untouched.

### Tests
33 total: gate opens for all three new families; `image-host` follows a mocked direct anchor; `file-host` dispatches the click on a mocked control. 28 rules total (was 26 pre-1.10.0).

## 1.9.20 — 2026-08-23

### Added
- Menu command **"Open in bypass.link (manual fallback)"**: copies the current URL to the clipboard and opens [bypass.link](https://bypass.link). Evaluated for the automatic cascade and rejected — it requires an interactive hCaptcha per request (no programmatic API, no deep-link), so it ships as a manual escape hatch only. New grants: `GM_setClipboard`, `GM_openInTab` (with `window.open` fallback).

### Tests
- Menu registration regression: the fallback entry is always present.

## 1.9.19 — 2026-08-23

### Fixed
- **ouo.io's new Turnstile phase stalled the bypass**: the site now shows an interactive "I'm a human" gate *before* `#form-captcha`/`#form-go` exist, and the generic follow-up rules (`captcha-manual`, `single-external-link`, `bypass-city`) were gated behind `looksLikeShortlink()` — which scores 0 while no form has rendered, so nothing observed the captcha after a manual solve. New `genericGate()` (shortish **or** known host) opens those rules on dedicated hosts; `handleOuo` now detects the human check, tells the user, and waits up to 60s for the form instead of giving up in 8s.

### Tests
- `genericGate` regression: open on `ouo.io` with zero structural markers; closed on ordinary pages.

## 1.9.18 — 2026-08-23

### Fixed
- **LootLabs query-style gateways (`/s?XXXX`) never reached the API fallback**: `BYPASS_SERVICE_URL` only matched the path form `/s/...`, so links like `loot-link.com/s?fJTD` (Arceus X / Delta key gateways) ran the local decoders and, when they found nothing, ended silently — no trw.lat attempt, while the site cycled domain variants and reloaded. The regex now accepts both `/s/...` and `/s?...`.

### Tests
- Regex regression for query-style loot gateways on both `loot-link.com` and canonical `links.lootlabs.gg`.

## 1.9.17 — 2026-08-23

### Fixed
- **Linkvertise (and other SPAs) were dismissed as "not a shortlink"**: the generic gate ran before any dedicated rule and scored 0 on pages that had not hydrated yet (no `form#go-link`, no countdown text), so `main()` exited early and the `external-service` cascade never fired — caught live against a real link. New `knownShortener()` check lets hosts that own dedicated rules (`linkvertise`, loot family, `bstlar`, `ouo`, adfoc family, `aylink`, rekonise, mboost, bcvc, token/zafree/adlinkfly families and everything in `BYPASS_SERVICE_URL`) clear the gate regardless of rendering state.

### Tests
- Regression: a known host with zero structural indicators must still reach the trw.lat API and fall back to bypass.tools.
- The early-hook idempotency test now answers the GM mock — with the gate open, `main()` actually reaches `external-service`, which exposed the never-resolving default mock.

## 1.9.16 — 2026-08-23

Stability release — no new bypasses.

### Changed
- **`goto()` is now a redirect state machine** with three invariants: never navigate to the current destination (`sameAsCurrent`), never accept a cycle (any already-visited destination is rejected, including the entry URL — `A→B→C→A` dies), and never allow an endless chain (`MAX_HOPS = 10` hop budget). The entry page is seeded into the per-tab history so cycles back to it are caught; this subsumes and replaces the previous recent-window heuristics.
- acortalink's spoofed `window.open` now funnels through `goto()` instead of a raw `location.assign` — popup-sourced URLs get destination validation and loop protection too. `goto()` is now the single navigation door in the codebase.

### Tests
- Redirect-chain matrix: `A→B→A`, `A→B→C→A`, `A→B→C→D→E→A`, non-consecutive duplicate (`A→B→C→B`), and a 12-hop chain hitting the budget.
- `installEarlyHooks()` idempotency: calling it twice (and then `main()`) wraps `fetch` exactly once on loot-link hosts.

## 1.9.15 — 2026-08-23

### Fixed
- **`service-last-resort` was unreachable**: `main()` early-returned on `!shortish` before the rules loop, so when the cascade landed on `bypass.tools` (not a shortener page) the rule never ran and the adbypass.org fallback died at its second level. `main()` now treats delegation hosts as a gate exception; the protection suite (boost/popups/focus) still runs only on shortener pages.
- **Lootlabs WebSocket hook was installed too late**: it waited for DOMContentLoaded + the shortish gate, missing any `r:` payload sent by the page's own scripts before that. New `installEarlyHooks()` runs right after the exclusion checks at document-start and installs host-gated interception immediately.
- Same late-hook problem in `bstlar` (tasks XHR) and `lootlink-local` (`window.fetch`): both hooks are now installed early via `installEarlyHooks()`; lootlink snapshots pre-rule responses and replays them once the rule knows which URLs matter (CDN_DOMAIN/syncer from the `p` global).
- **Anti-loop missed A→B→A cycles**: with `sameAsCurrent` now comparing the query string, a 2-URL ping-pong was possible. `goto()` now blocks an immediate bounce or any target seen twice in the last 4 hops.

### Changed
- `sameAsCurrent()` compares origin + pathname + search (hash ignored): destinations differing only in query params are no longer treated as the same page.

## 1.9.14 — 2026-08-23

### Added
- Lootlabs API fallback: when the local XOR decode of the `r:` WebSocket payload yields no plausible URL, the raw payload is sent to `https://trw.lat/api/clientSides/lootlabs` and the returned `pyl` destination is used (validated by `isPlausibleUrl`). This mirrors F.E.A.R's lootlabs resolution **without** its `USC:eval(...)` server-command model — only a destination string is ever consumed, never remote code.
- `links.lootlabs.gg` added to `BYPASS_SERVICE_URL` so the page-level `external-service` rule provides an API fallback when the WebSocket interception does not fire.
- `resolveLootlabsViaApi` exported for unit testing.

## 1.9.13 — 2026-08-23

### Performance / Security (less intrusion on normal pages)
- `main()`: `prepareBoost()`, `installNetworkDestCapture()` and `enableInteractions()` now only run when the page is detected as a shortlink (`if (!shortish) return` early); previously they ran on EVERY page, overriding `setTimeout`/`setInterval`, `fetch` and `XMLHttpRequest` globally on ordinary sites
- `installNetworkDestCapture()`: installed lazily, right before the `network-capture` rule, instead of at load — reduces network interception on normal pages
- `setc-form`: `when: () => true` replaced by `document.querySelector('form#setc, form#landing [name="go"]') !== null`, eliminating the 4s wait on pages without that form
- `looksLikeShortlink()`: memoized for the current `document`, computed once and reused by the rules (previously repeated the heavy scan on every `when`)
- `goto()`: now validates with `isPlausibleUrl()` (http/https protocol + host containing a dot) as a universal guard — rules no longer need to validate manually; also normalizes the URL (`new URL(url).href`) before the loop history

## 1.9.12 — 2026-08-23

### Fixed
- `BYPASS_SERVICE_URL`: removed literal spaces before `linkvertise\.(?:com|net)` — the alternative was dead (normal Linkvertise URLs didn't match the `external-service` rule); covered by a test
- `readGlobal`: validates `name` against `^[A-Za-z0-9_$]+$` to prevent a page value from becoming a code-injection sink in the future
- `handleServiceLastResort`: waits 5s before forwarding to adbypass.org, and only forwards if `bypass.tools` didn't redirect (previously jumped immediately at `@run-at document-start`, nullifying the 2nd-level delegation)

## 1.9.11 — 2026-08-22

### Added
- `handleLinkvertiseEasy`: now accepts `r` in hash (`#r=`) and base64url, in addition to `?r=` (Linkvertise .com/.net)
- `ADLINKFLY_HOSTS`: curated list of AdLinkFly shorteners (shortly.xyz, wadooo.com, lnk.news, uiz.io, tik.lat, skiplink.io, link-to.net, gplinks.in, paster.so, earnmm.com, cutwin.co, xslinks.com etc.) with an `adlinkfly-hosts` rule that triggers the bypass even without the shortlink "hints"
- `handleBypassCity`: fallback that queries `bypass.city` and extracts the destination from the returned HTML (last option before the manual CAPTCHA)

## 1.9.10 — 2026-08-22

### Added
- Broader coverage of current services (research vs FastForward/Universal Bypass 2026): `linkvertise.net` added to the Linkvertise family; `link-to.net`, `paster.so` and `gplinks.in` routed to the external bypass APIs

## 1.9.9 — 2026-08-22

### Added
- `cloudflareChallenging()`: detects the Cloudflare challenge interstitial (`#cf-challenge-running`, `cf-challenge-running` class, "Just a moment..." title, `challenges.cloudflare.com` iframe/script)
- `main()` now pauses before installing hooks (fetch/XHR/WebSocket/timer boost) when a Cloudflare challenge is active, avoiding interference with the CF CAPTCHA and redirect

## 1.9.8 — 2026-08-22

### Fixed
- `extractDestFromParams`: the path-segment chunk (`/goto/<b64>`) now uses `isPlausibleUrl()` instead of the old `/^https?:\/\//` check, matching query params and hash (reduces false-positive destinations)

## 1.9.7 — 2026-08-22

### Added
- `// @license MIT` in the header (required by Greasy Fork)

## 1.9.6 — 2026-08-22

### Added
- Configurable debug logging: `Debug logs` menu command toggles console output (on by default)

### Changed
- `extractDestFromParams` now requires a plausible domain (host contains a dot) before accepting a decoded destination, reducing false positives
- `single-external-link` no longer auto-redirects when the only external link is a known social/footer domain
- Documented rule ordering in `main()`: rules run sequentially and the first that acts wins; a slow rule (e.g. `captcha-manual`, up to 120s) delays later rules

### Fixed
- `handleLootLinkLocal` now logs fetch/response parse failures instead of failing silently
- `readGlobal` documented as requiring an internal string-literal `name` (never external data) to avoid script injection

## 1.9.5 — 2026-08-22

### Added
- `@exclude` header rules for sensitive sites (email, banks, payment) as an extra execution-surface guard on top of `EXCLUDE_HOSTS`

### Changed
- `adlinkfly` and `adlinkfly-captcha` rules now gated by `looksLikeShortlink()` instead of `() => true` (avoids firing waitFor on every page)
- `handleAcortalink` message listener now ignores events whose `origin` is not the page's own origin
- Unified loot-link / lootlabs XOR decoding into a single `xorDecode(encoded, keyLength = 5)` helper (replaces duplicated `decodeLootlabsPayload` and `decryptData`)

## 1.9.3 — 2026-08-22

### Changed
- `extractDestFromParams` path-segment filter no longer discards base64url segments (segments with `-`/`_` are now kept)
- `boost-ink` rule gated by host instead of `() => true`

## 1.9.2 — 2026-08-22

### Added
- `lootlink-local` rule: in-page loot-link bypass (reimplemented from GreasyFork #483207, MIT) for links exposing the `window.p` global

## 1.2.0 — 2026-08-22

### Added
- `network-capture` rule: hooks fetch/XHR at document-start and follows destination-shaped JSON responses from any shortener API call
- `boost-ink` rule: decodes the payload hidden behind boost.ink's internal marker key
- WPSafeLink JSON variant support (`atob(input).linkr` from `newwpsafelink` / `wpsafelink-landing` inputs)
- `url-destination`: base64 destinations hidden in path segments (`/goto/<b64>`, `/away/<b64>`) plus `shortid`/`id` params
- Task-wall detection: engagement gates (revlink, sub2go social unlockers) are left untouched — server-side validation cannot be bypassed locally

### Changed
- AdLinkFly retry loop is now adaptive: immediate first POST, then retries every 5s for 60s while clicking the invisible captcha and following the unlocked button
- Shortlink detection uses a multi-indicator confidence score instead of two binary checks
- Single-external-link detector scans more sources (meta refresh, data attributes, hidden inputs, JS assignments)

### Fixed
- Task-wall hints now scanned in page source too (they only exist inside inline scripts on revlink gates)

### Tests
- `tests/shortlink-skipper.test.js` (node:test): loads without error / registers the menu and doesn't interfere with the Cloudflare challenge
- `tests/handlers.test.js` (node:test): exercises the real code of `handleLinkvertiseEasy`, `handleAdLinkFly` and `handleBypassCity` with representative inputs (vm sandbox, no dependencies)
- Export guard (`module.exports`) + `main()` only auto-runs outside `module`: allows testing handlers in Node without affecting the browser
- Live test validated end-to-end in Helium + Violentmonkey: AdLinkFly (`skiplink.io`) redirected to the real destination; Linkvertise and bypass.city covered by unit tests. Harness in `test-live/` (mock server + CDP client)

## Earlier releases

- **0.9.x** — LootLabs WebSocket hook; browser-tested fixes
- **0.8.0** — rekonise + mboost rules
- **0.7.x** — per-domain disable menu; coverage audit vs ADLbypasser/ugiBypass lists
- **0.6.0** — confidence-based detection
- **0.5.0** — ugiBypass families (token-link, zafree, setc-form, bcvc flow)
- **0.4.0** — debloated fork techniques (acortalink, bstlar, linkvertise-easy, external-service)
- **0.3.0** — ADLbypasser handler families (ouo, adfoc, aylink, bcvc, adlinkfly)
- **0.2.0** — captcha-manual assist + WPSafeLink template
