/* Wei-Ping Chan · "Spectrum Atlas" site script (one file for every page, including the blog posts).
   Palette picker (Night / Day), language,
   links that carry ?lang and ?theme, running head, channel marks, reveals,
   the hero film, photon field and count-ups (home), the blog tag filter,
   the collaboration atlas (in-house dot-matrix map, no tiles, no library)
   and the easter eggs. Motion pauses off-screen and respects reduced motion. */
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isPost = document.body.classList.contains('post-page');
  /* Paths. data-root on <html> = the way from this page to the site root for assets (images, video):
     "" on root pages, "../" on blog/ and zh/ pages, "../../" on zh/blog/ pages (written by tools/build.py).
     data-page-lang="zh" marks the generated 中文 copies under zh/ (their default reading language). */
  var ASSET = root.getAttribute('data-root'); if (ASSET == null) ASSET = isPost ? '../' : '';
  var asset = function (p) { p = String(p || ''); return /^(https?:|data:|\/|\.\.\/)/.test(p) ? p : ASSET + p; };
  var PAGE_LANG = root.getAttribute('data-page-lang') === 'zh' ? 'zh' : 'en';
  var LANG_KEY = 'wpc-blog-lang';      // shared with the live blog
  var THEME_KEY = 'wpc-f-theme';
  var THEMES = ['amber', 'paper'];   // round 4: ice / spectral retired; ?theme=ice falls back to amber
  // round 6f: the picker says Night (amber) / Day (paper); ?theme=night|day are accepted and links carry ?theme=day
  var THEME_ALIAS = { night: 'amber', day: 'paper' }, THEME_PUBLIC = { amber: 'night', paper: 'day' };
  var lang = function () { return root.getAttribute('data-reading') === 'zh' ? 'zh' : 'en'; };
  var theme = function () { var t = root.getAttribute('data-theme'); return THEMES.indexOf(t) > -1 ? t : 'amber'; };
  var cssVar = function (n) { return getComputedStyle(root).getPropertyValue(n).trim(); };
  var langHooks = [], themeHooks = [];
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var tr = function (m) { return m && typeof m === 'object' ? (m[lang()] || m.en) : m; };

  /* ---------------- links carry ?lang=zh and ?theme= ---------------- */
  function syncLinks() {
    $$('a[href]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (!h || /^(https?:|mailto:|#|javascript:)/.test(h) || !/\.html/.test(h)) return;
      var hash = '', i = h.indexOf('#'); if (i > -1) { hash = h.slice(i); h = h.slice(0, i); }
      var base = h.split('?')[0], q = new URLSearchParams(h.split('?')[1] || '');
      q.delete('lang'); q.delete('theme');
      if (lang() !== PAGE_LANG) q.set('lang', lang());   // the zh/ copies read 中文 by default, the root pages English
      if (theme() !== 'amber') q.set('theme', THEME_PUBLIC[theme()]);
      var qs = q.toString();
      a.setAttribute('href', base + (qs ? '?' + qs : '') + hash);
    });
  }
  function syncUrl() {
    try {
      var u = new URL(location.href);
      if (lang() !== PAGE_LANG) u.searchParams.set('lang', lang()); else u.searchParams.delete('lang');
      if (theme() !== 'amber') u.searchParams.set('theme', THEME_PUBLIC[theme()]); else u.searchParams.delete('theme');
      history.replaceState(null, '', u);
    } catch (e) {}
  }

  /* canonical + og:url follow the reading language, so "?lang=zh" on an English URL points search engines at the zh/ copy */
  function syncCanonical() {
    var alt = $('link[rel="alternate"][hreflang="' + (lang() === 'zh' ? 'zh-Hant' : 'en') + '"]'), can = $('link[rel="canonical"]');
    if (!alt || !can) return;
    can.setAttribute('href', alt.getAttribute('href'));
    var og = $('meta[property="og:url"]'); if (og) og.setAttribute('content', alt.getAttribute('href'));
  }

  /* ---------------- palette picker: Night (amber, default) / Day (paper); stored on this device ---------------- */
  function setTheme(t, persist) {
    if (THEMES.indexOf(t) < 0) t = 'amber';
    root.setAttribute('data-theme', t);
    $$('.pal input[name="pal"]').forEach(function (r) { r.checked = r.value === t; });
    if (persist) { try { localStorage.setItem(THEME_KEY, t); } catch (e) {} syncUrl(); }
    syncLinks();
    themeHooks.forEach(function (f) { f(t); });
  }
  (function () { var q = new URLSearchParams(location.search).get('theme'); if (q && THEME_ALIAS[q]) q = THEME_ALIAS[q]; if (q && THEMES.indexOf(q) < 0) q = 'amber'; if (THEMES.indexOf(q) > -1) { try { localStorage.setItem(THEME_KEY, q); } catch (e) {} } })();
  var pal = $('#pal'), palBtn = $('.pal-btn'), palPanel = $('#pal-panel');
  function openPal(open) {
    if (!palPanel) return;
    palPanel.hidden = !open; palBtn.setAttribute('aria-expanded', String(open));
    if (open) { var c = $('.pal input:checked') || $('.pal input'); if (c) c.focus(); } else palBtn.focus();
  }
  if (pal) {
    palBtn.addEventListener('click', function () { openPal(palPanel.hidden); });
    $('.pal-x').addEventListener('click', function () { openPal(false); });
    $$('.pal input[name="pal"]').forEach(function (r) { r.addEventListener('change', function () { if (r.checked) setTheme(r.value, true); }); });
    pal.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !palPanel.hidden) { e.stopPropagation(); openPal(false); } });
    document.addEventListener('click', function (e) { if (!palPanel.hidden && !pal.contains(e.target)) { palPanel.hidden = true; palBtn.setAttribute('aria-expanded', 'false'); } });
  }

  /* ---------------- language (the post uses blog-post.js for its own toggle) ---------------- */
  var TITLE_EN = root.getAttribute('data-title-en') || document.title, TITLE_ZH = root.getAttribute('data-title-zh') || TITLE_EN;   // zh/ copies carry data-title-en
  function applyLang(l, persist) {
    root.setAttribute('data-reading', l);
    root.lang = l === 'zh' ? 'zh-Hant' : 'en';
    document.title = l === 'zh' ? TITLE_ZH : TITLE_EN;
    $$('[data-set-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-set-lang') === l)); });
    $$('img[data-alt-zh]').forEach(function (img) {
      if (!img.hasAttribute('data-alt-en')) img.setAttribute('data-alt-en', img.alt);
      img.alt = l === 'zh' ? img.getAttribute('data-alt-zh') : img.getAttribute('data-alt-en');
    });
    $$('a[data-href-zh]').forEach(function (a) {   // round 11: links whose target differs by reading language (event pages)
      if (!a.hasAttribute('data-href-en')) a.setAttribute('data-href-en', a.getAttribute('href'));
      a.setAttribute('href', l === 'zh' ? a.getAttribute('data-href-zh') : a.getAttribute('data-href-en'));
    });
    $$('[data-aria-zh]').forEach(function (el) {
      if (!el.hasAttribute('data-aria-en')) el.setAttribute('data-aria-en', el.getAttribute('aria-label') || '');
      el.setAttribute('aria-label', l === 'zh' ? el.getAttribute('data-aria-zh') : el.getAttribute('data-aria-en'));
    });
    if (persist) { try { localStorage.setItem(LANG_KEY, l); } catch (e) {} syncUrl(); }
    syncLinks(); syncCanonical();
    langHooks.forEach(function (f) { f(l); });
  }
  if (!isPost) $$('[data-set-lang]').forEach(function (b) { b.addEventListener('click', function () { applyLang(b.getAttribute('data-set-lang'), true); }); });

  /* ---------------- mobile menu ---------------- */
  var menuBtn = $('.menu-btn'), menu = $('#mobile-menu');
  if (menuBtn && menu) {
    menuBtn.addEventListener('click', function () { var o = menu.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }); });
  }

  /* ---------------- channel marks: brand bars + section rulers ----------------
     Unlit bars are neutral. Only the lit bar takes its mark colour, so even the
     spectral palette shows one small hue at a time, never a rainbow strip. */
  var brand = $('#brand-mark');
  if (brand) { var bh = ''; for (var bi = 1; bi <= 11; bi++) bh += '<i style="--c:var(--m' + bi + ')"></i>'; brand.innerHTML = bh; }
  $$('.ruler .bars').forEach(function (b) {
    var on = +b.getAttribute('data-on'), h = '';
    for (var i = 1; i <= 11; i++) h += '<i' + (i === on ? ' class="on"' : '') + '></i>';
    b.innerHTML = h;
  });
  function lightBrand(ch) { if (brand) $$('i', brand).forEach(function (b, n) { b.classList.toggle('on', n === ch - 1); }); }

  /* ---------------- reveals ---------------- */
  var rev = $$('.reveal');
  if (reduced || !('IntersectionObserver' in window)) rev.forEach(function (el) { el.classList.add('in'); });
  else {
    var rIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rIO.unobserve(e.target); } }); }, { rootMargin: '0px 0px -6% 0px', threshold: .06 });
    rev.forEach(function (el) { rIO.observe(el); });
  }
  document.addEventListener('visibilitychange', function () { root.classList.toggle('tab-hidden', document.hidden); });

  /* ---------------- running head (A) + lit channel per section ---------------- */
  var head = $('#running-head'), current = null;
  function updateHead() {
    if (!head) return;
    head.textContent = current ? (current.getAttribute(lang() === 'zh' ? 'data-run-zh' : 'data-run-en') || '') : head.getAttribute(lang() === 'zh' ? 'data-zh' : 'data-en');
    head.lang = lang() === 'zh' ? 'zh-Hant' : 'en';
  }
  langHooks.push(updateHead);
  var runSecs = $$('[data-run-en]');
  if (runSecs.length && 'IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        current = e.target; updateHead();
        var ch = +(current.getAttribute('data-ch') || 4);
        lightBrand(ch);
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    runSecs.forEach(function (s) { ro.observe(s); });
  }
  lightBrand(runSecs.length ? +(runSecs[0].getAttribute('data-ch') || 4) : 4);

  /* Round 14 (Ping): the "Real fact" corner outputs are gone: the footer specimen label (flip to a fact),
     the IR toast and the "Field note" bubble. Nothing on the site pops up fun-fact text any more.
     renderFact / showNote stay as no-ops so older hooks never throw. */
  function renderFact() {}
  function showNote() {}
  var noteMsg = null;
  function hideNote() {}

  /* ---------------- EASTER EGG: IR view (tonal negative, one hue) ---------------- */
  var irBtn = $('#ir-btn');
  function toggleIR() {   // round 14: output = the page-wide tonal negative + the "IR view" stamp; no toast
    var on = root.classList.toggle('ir');
    if (irBtn) irBtn.setAttribute('aria-pressed', String(on));
  }
  if (irBtn) irBtn.addEventListener('click', toggleIR);
  var typed = '';
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (noteMsg) hideNote();
      if (root.classList.contains('ir')) toggleIR();
      if (menu && menu.classList.contains('open')) { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.focus(); }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || !e.key || e.key.length !== 1) return;
    var t = e.target;
    // bonus keys never fire while typing or while focus is on a link, button, a video, the picker or the photo sheet
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|VIDEO)$/.test(t.tagName) || (t.closest && t.closest('a, button, .pal, .sheet')))) return;
    typed = (typed + e.key.toLowerCase()).slice(-2);
    if (typed === 'ir') { toggleIR(); typed = ''; }
  });

  /* ---------------- blog posts: blog-post.js owns the article language toggle; follow it ---------------- */
  if (isPost && 'MutationObserver' in window) {
    new MutationObserver(function () { syncLinks(); syncCanonical(); updateHead(); }).observe(root, { attributes: true, attributeFilter: ['data-reading'] });
    var more = $('#more-grid');
    if (more) new MutationObserver(function () { syncLinks(); }).observe(more, { childList: true });   // "More posts" cards are re-rendered on a language switch
  }

  /* ================= HOME: hero =================
     Round 7: the Pl. I channel viewer (and its 1 to 5 / [ ] key egg) was removed at Ping's request;
     the intro film is now the hero visual (film code below, unchanged). */
  var hero = $('#hero');
  var heroVisible = true, particleTint = function () {};

  /* ---------------- photon / firefly field (EASTER EGG: blink-back) ---------------- */
  var cv = $('#photons'), ctx = cv && cv.getContext ? cv.getContext('2d') : null;
  var P = [], sprites = [], W = 0, Hh = 0, running = false, raf = 0, last = 0, ptr = { x: -9999, y: -9999, on: false }, greeted = 0, light = false, nMarks = 0;
  function hexA(hex, a) { var h = String(hex).replace('#', ''); if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); if (!/^[0-9a-f]{6}$/i.test(h)) h = 'e6a95a'; return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')'; }
  function makeSprites() {
    light = theme() === 'paper';
    // accent + warm white (amber) or accent + its lighter shade (paper); nothing cool
    var cols = light ? [cssVar('--acc'), cssVar('--acc-hi')] : [cssVar('--acc'), '#fff4de'];
    nMarks = 0;
    sprites = cols.map(function (col) {
      var s = document.createElement('canvas'); s.width = s.height = 48;
      var g = s.getContext('2d'), gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
      gr.addColorStop(0, light ? hexA(col, 1) : '#fff6e6'); gr.addColorStop(.2, hexA(col, light ? .8 : 1)); gr.addColorStop(.48, hexA(col, .3)); gr.addColorStop(1, hexA(col, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 48, 48); return s;
    });
    P.forEach(function (p) { p.c = pickSprite(); });
  }
  function pickSprite() { var r = Math.random(); if (nMarks && r < .3) return 2 + ((Math.random() * nMarks) | 0); return r < .78 ? 0 : 1; }
  function spawn() { return { x: Math.random() * W, y: Math.random() * Hh, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25, s: 4 + Math.random() * 8, c: pickSprite(), ph: Math.random() * 6.28, per: 2.6 + Math.random() * 4, flash: 0, delay: -1 }; }
  function sizeCanvas() {
    var r = hero.getBoundingClientRect(), small = r.width < 640;
    var DPR = Math.min(window.devicePixelRatio || 1, small ? 1 : 1.5);      // DPR cap
    W = r.width; Hh = r.height;
    cv.width = Math.round(W * DPR); cv.height = Math.round(Hh * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var n = Math.max(14, Math.min(small ? 22 : 60, Math.round(W * Hh / 16000)));   // particle cap
    while (P.length < n) P.push(spawn()); P.length = n;
  }
  function drawFrame(dt, still) {
    ctx.clearRect(0, 0, W, Hh);
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
    var now = performance.now() / 1000;
    for (var i = 0; i < P.length; i++) {
      var p = P[i];
      if (!still) {
        var dx = ptr.x - p.x, dy = ptr.y - p.y, d2 = dx * dx + dy * dy;
        if (ptr.on && d2 < 25600) { var d = Math.sqrt(d2) + .01; p.vx += (dx / d * .012 - dy / d * .02) * dt; p.vy += (dy / d * .012 + dx / d * .02) * dt; }
        p.vx += (Math.random() - .5) * .01 * dt; p.vy += (Math.random() - .5) * .01 * dt;
        p.vx *= .985; p.vy *= .985;
        var sp = Math.hypot(p.vx, p.vy); if (sp > 1.1) { p.vx *= 1.1 / sp; p.vy *= 1.1 / sp; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20; if (p.y < -20) p.y = Hh + 20; if (p.y > Hh + 20) p.y = -20;
        if (p.delay > 0) { p.delay -= dt / 60; if (p.delay <= 0) { p.flash = 1; p.delay = -1; } }
        p.flash *= Math.pow(.955, dt);
      }
      var blink = Math.pow(Math.max(0, Math.sin(p.ph + now * 6.28 / p.per)), 8);
      var a = (still ? .42 : (.16 + .6 * blink + p.flash)) * (light ? .55 : 1);
      var size = p.s * (1 + p.flash * 1.6) * (p.c > 1 ? .7 : 1);
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(sprites[p.c] || sprites[0], p.x - size, p.y - size, size * 2, size * 2);
      if (p.flash > .05) { ctx.globalAlpha = p.flash * .5; ctx.strokeStyle = cssVar('--acc'); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, size * 1.6 + (1 - p.flash) * 30, 0, 6.283); ctx.stroke(); }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  function loop(t) { if (!running) return; var dt = last ? Math.min(3, (t - last) / 16.67) : 1; last = t; drawFrame(dt, false); raf = requestAnimationFrame(loop); }
  function start() { if (running || reduced || !ctx) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  if (cv && ctx && hero) {
    sizeCanvas(); makeSprites(); drawFrame(0, true);
    particleTint = function () { P.forEach(function (p) { if (Math.random() < .3) p.flash = Math.max(p.flash, .5); }); if (!running) drawFrame(0, true); };
    themeHooks.push(function () { makeSprites(); if (!running) drawFrame(0, true); });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { sizeCanvas(); if (!running) drawFrame(0, true); }, 150); });
    hero.addEventListener('pointermove', function (e) { var r = hero.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true; });
    hero.addEventListener('pointerleave', function () { ptr.on = false; });
    hero.addEventListener('click', function (e) {
      if (e.target.closest('a, button, input, video, .hero-film, figure')) return;
      var r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null, bd = 4900;
      P.forEach(function (p) { var d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (d < bd) { bd = d; best = p; } });
      if (!best) return;
      best.flash = 1.2;
      P.forEach(function (p) { if (p !== best) { var d = Math.hypot(p.x - best.x, p.y - best.y); if (d < 240) p.delay = .15 + d / 400; } });
      greeted++;
      var g = $('#greet');
      if (g) { g.textContent = lang() === 'zh' ? ('螢火蟲回應了你 ×' + greeted) : ('A firefly blinked back ×' + greeted); g.classList.add('on'); clearTimeout(g._t); g._t = setTimeout(function () { g.classList.remove('on'); }, 2600); }
      if (reduced) drawFrame(0, true);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { heroVisible = es[0].isIntersecting; if (heroVisible && !document.hidden) start(); else stop(); }, { threshold: 0.02 }).observe(hero);
    } else start();
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (heroVisible) start(); });
  }

  /* ---------------- count-up numbers (final values are in the HTML) ---------------- */
  var counts = $$('.count');
  if (counts.length && !reduced && 'IntersectionObserver' in window) {
    counts.forEach(function (el) { el.setAttribute('data-final', el.textContent); el.textContent = '0'; });
    var cIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; cIO.unobserve(e.target);
        var el = e.target, to = +el.getAttribute('data-to'), t0 = performance.now(), dur = to < 40 ? 900 : 1400;
        (function step(t) {
          var k = Math.min(1, (t - t0) / dur), v = 1 - Math.pow(1 - k, 3);
          el.textContent = Math.round(to * v).toLocaleString('en-US');
          if (k < 1) requestAnimationFrame(step); else el.textContent = el.getAttribute('data-final');
        })(t0);
      });
    }, { threshold: .5 });
    counts.forEach(function (el) { cIO.observe(el); });
  }

  /* research figures: one tone by default (no big multi-hue areas), original colours on demand */
  $$('.cm-toggle').forEach(function (b) {
    b.addEventListener('click', function () { var pl = b.closest('.plate, .fig'), on = !pl.classList.contains('orig'); pl.classList.toggle('orig', on); b.setAttribute('aria-pressed', String(on)); });
  });

  /* ================= BLOG: tag filter ================= */
  var list = $('#post-list');
  if (list) {
    var chipsB = $$('.chips .chip-btn'), cards = $$('.post-card', list), countEl = $('#bl-count');
    var TAGZH = { Education: '教育', AI: 'AI', Research: '研究', Society: '社會', Ethics: '倫理', Taiwan: '台灣', Industry: '產業' };
    var curTag = 'all';
    var renderCount = function () {
      var n = cards.filter(function (c) { return !c.hidden; }).length;
      if (!countEl) return;
      countEl.innerHTML = curTag === 'all'
        ? '<span data-lang="en">' + n + ' posts · newest first</span><span data-lang="zh" lang="zh-Hant">' + n + ' 篇文章 · 由新到舊</span>'
        : '<span data-lang="en">' + n + ' of ' + cards.length + ' posts · ' + esc(curTag) + '</span><span data-lang="zh" lang="zh-Hant">' + cards.length + ' 篇中的 ' + n + ' 篇 · ' + esc(TAGZH[curTag] || curTag) + '</span>';
    };
    chipsB.forEach(function (b) {
      b.addEventListener('click', function () {
        curTag = b.getAttribute('data-tag');
        chipsB.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        cards.forEach(function (c) { c.hidden = !(curTag === 'all' || (' ' + c.getAttribute('data-tags') + ' ').indexOf(' ' + curTag + ' ') > -1); if (!c.hidden) c.classList.add('in'); });
        renderCount();
      });
    });
  }

  /* ================= COLLABORATIONS: the field atlas ================= */
  var mapStage = $('#map-stage'), svg = $('#atlas-svg'), DATA = window.WPC_COLLAB;
  if (mapStage && svg && DATA) (function () {
    var C = DATA.COLLAB, F = DATA.FIELDS;
    var VW = 1000, VH = 520, KMAX = 14;
    var view = { cx: 500, cy: 260, k: 1 }, anim = null, sel = -1, openKey = '', fieldOn = 'all';
    var landEl = $('.land', svg), arcsG = $('#arcs'), spokesG = $('#spokes'), clustersG = $('#clusters'), hubLabel = $('#hub-label'), mothLayer = $('#moth-layer');
    var tip = $('#map-tip'), zoomRo = $('#map-zoom'), ctrl = $('#map-ctrl'), readout = $('#readout');
    var rows = $$('.c-row'), chipsF = $$('.map-legend .chip-btn');
    var NS = 'http://www.w3.org/2000/svg';
    var GLY = {};
    var nodes = $$('#nodes .node', svg).map(function (el) {
      var i = +el.getAttribute('data-i');
      GLY[el.getAttribute('data-f')] = GLY[el.getAttribute('data-f')] || $$('.glyph', el).map(function (g) { return g.outerHTML; }).join('');
      return { i: i, el: el, x: +el.getAttribute('data-x'), y: +el.getAttribute('data-y'), f: el.getAttribute('data-f'), dx: 0, dy: 0, vis: true, shown: true };
    });
    nodes.forEach(function (n) { n.dx = n.x; n.dy = n.y; });
    var arcs = {}; $$('path', arcsG).forEach(function (p) { arcs[p.getAttribute('data-i')] = p; });
    var hub = { x: nodes[0].x, y: nodes[0].y };
    if (ctrl) ctrl.hidden = false;
    if (hubLabel) { hubLabel.removeAttribute('x'); hubLabel.removeAttribute('y'); }

    // the viewBox always matches the stage's aspect ratio, so a taller phone stage simply starts zoomed in
    var AR = function () { return svg.clientWidth ? svg.clientHeight / svg.clientWidth : VH / VW; };
    var KMIN = function () { return Math.max(1, VW * AR() / VH); };
    var HOME = function () { var k = KMIN(); return { cx: k > 1.05 ? 545 : 500, cy: 260, k: k }; };
    var vb = function (v) { var w = VW / v.k, h = w * AR(); var x = Math.max(0, Math.min(VW - w, v.cx - w / 2)), y = Math.max(0, Math.min(VH - h, v.cy - h / 2)); return { x: x, y: y, w: w, h: h }; };
    var clampView = function (v) { v = { cx: v.cx, cy: v.cy, k: Math.max(KMIN(), Math.min(KMAX, v.k)) }; var b = vb(v); return { cx: b.x + b.w / 2, cy: b.y + b.h / 2, k: v.k }; };
    var ppu = function () { return (svg.clientWidth || 800) / (VW / view.k); };   // screen px per map unit

    /* clustering in screen space: nodes closer than R px merge into a ring */
    var clusters = [];
    function cluster() {
      var s = ppu(), R = 15, out = [], used = {};
      var vis = nodes.filter(function (n) { return n.vis; });
      vis.forEach(function (n) {
        if (used[n.i]) return;
        var m = [n]; used[n.i] = 1;
        vis.forEach(function (o) { if (!used[o.i] && Math.hypot((o.x - n.x) * s, (o.y - n.y) * s) < R) { m.push(o); used[o.i] = 1; } });
        var cx = 0, cy = 0; m.forEach(function (o) { cx += o.x; cy += o.y; });
        out.push({ m: m, x: cx / m.length, y: cy / m.length, key: m.map(function (o) { return o.i; }).sort(function (a, b) { return a - b; }).join(',') });
      });
      return out;
    }
    function render() {
      var b = vb(view), s = ppu();
      svg.setAttribute('viewBox', b.x.toFixed(2) + ' ' + b.y.toFixed(2) + ' ' + b.w.toFixed(2) + ' ' + b.h.toFixed(2));
      mapStage.classList.toggle('zoomed', view.k > KMIN() + .05);
      // dot matrix: dots keep a constant screen size while their spacing grows (2 degree grid ~ 6.4 units)
      if (landEl) landEl.setAttribute('stroke-width', Math.max(1, Math.min(4.2, 6.4 * s * .42)).toFixed(2));
      var gs = (s < .6 ? 1.15 : 1.45) / s;
      clusters = cluster();
      var spokes = '', ch = '';
      var openStill = false;
      clusters.forEach(function (c) {
        if (c.m.length === 1) { var n = c.m[0]; n.dx = n.x; n.dy = n.y; n.shown = true; return; }
        var isOpen = c.key === openKey;
        if (isOpen) openStill = true;
        if (isOpen) {
          var Rr = Math.max(34, c.m.length * 8) / s;
          c.m.forEach(function (n, j) {
            var a = -Math.PI / 2 + j * 2 * Math.PI / c.m.length;
            n.dx = c.x + Rr * Math.cos(a); n.dy = c.y + Rr * Math.sin(a); n.shown = true;
            spokes += '<line class="spoke" x1="' + n.x.toFixed(3) + '" y1="' + n.y.toFixed(3) + '" x2="' + n.dx.toFixed(3) + '" y2="' + n.dy.toFixed(3) + '"/>';
          });
          spokes += '<circle cx="' + c.x.toFixed(3) + '" cy="' + c.y.toFixed(3) + '" r="' + (2 / s).toFixed(3) + '" fill="var(--fg-2)"/>';
        } else {
          c.m.forEach(function (n) { n.shown = false; n.dx = n.x; n.dy = n.y; });
          ch += '<g class="cluster node" data-key="' + c.key + '" transform="translate(' + c.x.toFixed(3) + ' ' + c.y.toFixed(3) + ') scale(' + (1 / s).toFixed(4) + ')">' +
            '<circle class="hit" r="16"/><circle class="cring" r="11"/><circle r="4.5" fill="var(--acc)"/><text class="count" x="13" y="-9">' + c.m.length + '</text></g>';
        }
      });
      if (openKey && !openStill) openKey = '';
      spokesG.innerHTML = spokes; clustersG.innerHTML = ch;
      nodes.forEach(function (n) {
        n.el.style.display = n.shown || !n.vis ? '' : 'none';
        if (!n.vis) { n.dx = n.x; n.dy = n.y; }
        n.el.setAttribute('transform', 'translate(' + n.dx.toFixed(3) + ' ' + n.dy.toFixed(3) + ') scale(' + gs.toFixed(4) + ')');
        n.el.classList.toggle('dim', !n.vis);
        n.el.classList.toggle('sel', n.i === sel);
      });
      if (hubLabel) hubLabel.style.opacity = view.k > 2.5 ? '0' : '';
      if (hubLabel) hubLabel.setAttribute('transform', 'translate(' + (hub.x + 12 / s).toFixed(3) + ' ' + (hub.y + 22 / s).toFixed(3) + ') scale(' + (1.45 / s).toFixed(4) + ')');
      if (zoomRo) {
        var lat = (260 - (b.y + b.h / 2)) / 182.79 / 1.0072 * 57.2958;
        zoomRo.textContent = '×' + view.k.toFixed(1) + ' · ' + Math.abs(lat).toFixed(0) + '°' + (lat >= 0 ? 'N' : 'S');
      }
      if (ctrl) { $('[data-zoom="in"]', ctrl).disabled = view.k >= KMAX - .01; $('[data-zoom="out"]', ctrl).disabled = view.k <= KMIN() + .01; }
      positionMoth();
    }
    function goTo(target, done) {
      target = clampView(target);
      if (anim) cancelAnimationFrame(anim.raf);
      if (reduced) { view = target; render(); if (done) done(); return; }
      var from = { cx: view.cx, cy: view.cy, k: view.k }, t0 = performance.now(), dur = 750;
      anim = {};
      (function step(t) {
        var p = Math.min(1, (t - t0) / dur), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        var lk = Math.log(from.k) + (Math.log(target.k) - Math.log(from.k)) * e;   // zoom in log space
        view = { cx: from.cx + (target.cx - from.cx) * e, cy: from.cy + (target.cy - from.cy) * e, k: Math.exp(lk) };
        render();
        if (p < 1) anim.raf = requestAnimationFrame(step); else { anim = null; if (done) done(); }
      })(t0);
    }
    function fitTo(list, kcap) {
      if (!list.length) return HOME();
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      list.forEach(function (n) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y); });
      var w = Math.max(x1 - x0, 1) * 1.5 + 40, h = Math.max(y1 - y0, 1) * 1.5 + 40;
      var k = Math.max(KMIN(), Math.min(kcap || KMAX, VW / w, VW * AR() / h));
      return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k: k };
    }
    function clusterOf(i) { for (var c = 0; c < clusters.length; c++) if (clusters[c].m.some(function (n) { return n.i === i; })) return clusters[c]; return null; }

    /* readout panel */
    function coord(c) { return Math.abs(c.lat).toFixed(3) + '° ' + (c.lat >= 0 ? 'N' : 'S') + ' · ' + Math.abs(c.lng).toFixed(3) + '° ' + (c.lng >= 0 ? 'E' : 'W'); }
    function renderReadout() {
      if (!readout) return;
      if (sel < 0) return;
      var c = C[sel], zh = lang() === 'zh', f = F[c.field];
      var primary = zh && c.nameZh ? c.nameZh : c.name, second = zh ? (c.nameZh ? c.name : '') : (c.nameZh || '');
      var tags = (c.note ? '<span class="note"' + (zh ? ' lang="zh-Hant"' : '') + '>' + esc(tr(c.note)) + '</span>' : '') +
        (c.pubs && c.pubs.length ? c.pubs.map(function (p) { return '<span>' + esc(p) + '</span>'; }).join('') : '<span' + (zh ? ' lang="zh-Hant"' : '') + '>' + (zh ? '合作進行中' : 'Active collaboration') + '</span>');
      var Lz = zh ? ' lang="zh-Hant"' : '';
      readout.innerHTML =
        '<p class="ro-idx mono"><span>NODE ' + pad(sel + 1) + ' / ' + C.length + '</span><span>' + (zh ? '已選取' : 'Selected') + '</span></p>' +
        '<p class="ro-name">' + esc(primary) + (second ? '<small' + (zh ? ' lang="en"' : ' lang="zh-Hant"') + '>' + esc(second) + '</small>' : '') + '</p>' +
        '<p class="ro-field" style="--fc:var(--f-' + c.field + ')"><svg viewBox="-6 -6 12 12" aria-hidden="true">' + (GLY[c.field] || '').replace(/class="glyph solid"/g, 'class="solid"').replace(/class="glyph( x)?"/g, '') + '</svg><span' + Lz + '>' + esc(tr(f.label)) + '</span></p>' +
        '<p class="ro-inst"' + Lz + '>' + esc(tr(c.inst)) + '</p>' +
        '<p class="ro-loc"' + Lz + '>' + esc(tr(c.loc)) + '</p>' +
        '<p class="ro-coord mono">' + coord(c) + '</p>' +
        '<div class="ro-tags">' + tags + '</div>';
    }
    langHooks.push(renderReadout);

    function hot(i, on) {
      nodes.forEach(function (n) { if (n.i === i) n.el.classList.toggle('hot', on); });
      if (arcs[i]) arcs[i].classList.toggle('hot', on || i === sel);
      rows.forEach(function (r) { if (+r.getAttribute('data-i') === i) r.classList.toggle('hot', on); });
    }
    function select(i, opts) {
      opts = opts || {};
      if (sel > -1 && arcs[sel]) arcs[sel].classList.remove('hot');
      sel = i;
      rows.forEach(function (r) { r.setAttribute('aria-pressed', String(+r.getAttribute('data-i') === i)); });
      if (arcs[i]) arcs[i].classList.add('hot');
      renderReadout();
      var n = nodes[i];
      if (!n.vis) setField('all', true);
      var target = { cx: n.x, cy: n.y, k: Math.max(view.k, 6) };
      goTo(target, function () {
        var c = clusterOf(i);
        if (c && c.m.length > 1) { openKey = c.key; render(); }
        else render();
      });
      if (opts.scroll) {
        var r = mapStage.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) mapStage.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      }
      idle();
    }
    function setField(f, silent) {
      fieldOn = f;
      chipsF.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-field') === f)); });
      nodes.forEach(function (n) { n.vis = f === 'all' || n.f === f; });
      $$('.c-group').forEach(function (g) { g.hidden = !(f === 'all' || g.getAttribute('data-group') === f); });
      $$('path', arcsG).forEach(function (p) { var n = nodes[+p.getAttribute('data-i')]; p.style.opacity = n.vis ? '' : '0'; });
      var mc = $('#map-count'); if (mc) mc.textContent = nodes.filter(function (n) { return n.vis; }).length + ' NODES';
      openKey = '';
      if (!silent) goTo(f === 'all' ? HOME() : fitTo(nodes.filter(function (n) { return n.vis; }), 5));
      else render();
    }

    /* events: nodes, clusters, list, chips, zoom, pan */
    svg.addEventListener('pointerover', function (e) {
      var g = e.target.closest && e.target.closest('.node'); if (!g || g.classList.contains('cluster')) return;
      var i = +g.getAttribute('data-i'); hot(i, true);
      var c = C[i], r = mapStage.getBoundingClientRect(), gr = g.getBoundingClientRect();
      tip.textContent = lang() === 'zh' && c.nameZh ? c.nameZh : c.name;
      tip.style.left = (gr.left + gr.width / 2 - r.left) + 'px'; tip.style.top = (gr.top - r.top) + 'px'; tip.classList.add('on');
    });
    svg.addEventListener('pointerout', function (e) {
      var g = e.target.closest && e.target.closest('.node'); if (!g || g.classList.contains('cluster')) return;
      hot(+g.getAttribute('data-i'), false); tip.classList.remove('on');
    });
    var drag = null, moved = false;
    svg.addEventListener('click', function (e) {
      if (moved) return;
      var cg = e.target.closest && e.target.closest('.cluster');
      if (cg) {
        var key = cg.getAttribute('data-key'), ids = key.split(',').map(Number);
        var mem = ids.map(function (i) { return nodes[i]; });
        goTo(fitTo(mem, 12), function () { var c = clusterOf(ids[0]); if (c && c.m.length > 1) openKey = c.key; render(); });
        idle(); return;
      }
      var g = e.target.closest && e.target.closest('.node');
      if (g) select(+g.getAttribute('data-i'));
    });
    svg.addEventListener('dblclick', function (e) {
      if (e.target.closest && e.target.closest('.node')) return;
      var r = svg.getBoundingClientRect(), b = vb(view);
      var mx = b.x + (e.clientX - r.left) / r.width * b.w, my = b.y + (e.clientY - r.top) / r.height * b.h;
      goTo({ cx: mx, cy: my, k: Math.min(KMAX, view.k * 2) }); idle();
    });
    mapStage.addEventListener('pointerdown', function (e) {
      var bb = vb(view); if ((bb.w > VW - 1 && bb.h > VH - 1) || e.target.closest('.map-ctrl')) return;
      drag = { x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy, id: e.pointerId }; moved = false;
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      if (!moved) { moved = true; mapStage.classList.add('dragging'); try { mapStage.setPointerCapture(drag.id); } catch (er) {} }
      var s = ppu();
      view = clampView({ cx: drag.cx - dx / s, cy: drag.cy - dy / s, k: view.k }); render(); idle();
    });
    window.addEventListener('pointerup', function () { if (drag) { drag = null; mapStage.classList.remove('dragging'); setTimeout(function () { moved = false; }, 0); } });
    if (ctrl) ctrl.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var z = b.getAttribute('data-zoom');
      if (z === 'in') goTo({ cx: view.cx, cy: view.cy, k: Math.min(KMAX, view.k * 2) });
      if (z === 'out') goTo({ cx: view.cx, cy: view.cy, k: view.k / 2 });
      if (z === 'reset') { openKey = ''; goTo(HOME()); }
      idle();
    });
    rows.forEach(function (r) {
      var i = +r.getAttribute('data-i');
      r.addEventListener('click', function () { select(i, { scroll: true }); });
      r.addEventListener('mouseenter', function () { hot(i, true); });
      r.addEventListener('mouseleave', function () { hot(i, false); });
      r.addEventListener('focus', function () { hot(i, true); });
      r.addEventListener('blur', function () { hot(i, false); });
    });
    chipsF.forEach(function (b) { b.addEventListener('click', function () { setField(b.getAttribute('data-field')); idle(); }); });
    var rsT; window.addEventListener('resize', function () { clearTimeout(rsT); rsT = setTimeout(function () { view = clampView(view); render(); }, 120); });

    /* animation: arcs draw in once, nodes pulse, a scan line sweeps; all paused off-screen */
    var mapVisible = false, drawn = false;
    function setLive(on) {
      mapVisible = on;
      mapStage.classList.toggle('scanning', on && !reduced);
      mapStage.classList.toggle('paused', !on);
      if (on && !drawn && !reduced) {
        drawn = true; var s = ppu();
        $$('path', arcsG).forEach(function (p) { var L = p.getTotalLength(); p.style.setProperty('--len', (Math.max(L, L * s) + 8).toFixed(1)); });
        arcsG.classList.add('draw');
        setTimeout(function () { arcsG.classList.remove('draw'); }, 2800);
      }
      if (on) idle(); else stopMoth();
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { setLive(es[0].isIntersecting && !document.hidden); }, { threshold: .15 }).observe(mapStage);
    document.addEventListener('visibilitychange', function () { if (document.hidden) setLive(false); });

    /* EASTER EGG: a tiny moth migrates between two collaborator nodes when the map sits idle */
    var moth = null, mothT = 0, mothRaf = 0, flight = null, flights = 0;
    function makeMoth() {
      moth = document.createElementNS(NS, 'g');
      moth.setAttribute('class', 'map-moth');
      moth.innerHTML = '<g class="mw"><path d="M0 0 C-3 -7 -10 -8 -11 -4 C-11 -1 -6 1 0 1Z"/><path d="M0 0 C3 -7 10 -8 11 -4 C11 -1 6 1 0 1Z"/></g><path d="M-.8 -2 h1.6 v7 h-1.6z"/><circle r="14" fill="transparent"/>';
      mothLayer.appendChild(moth);
      moth.addEventListener('click', function (e) {
        e.stopPropagation();
        clearTimeout(mothT); cancelAnimationFrame(mothRaf); flights = Math.min(flights, 7); fly();   // round 14: a click shoos it on to another node (no note)
      });
    }
    function positionMoth() {
      if (!moth || !flight) return;
      var s = ppu(), p = flight.pos;
      moth.setAttribute('transform', 'translate(' + p.x.toFixed(3) + ' ' + p.y.toFixed(3) + ') scale(' + (1.1 / s).toFixed(4) + ') rotate(' + (flight.ang || 0).toFixed(1) + ')');
    }
    function idle() {
      clearTimeout(mothT);
      if (reduced || !mapVisible || flights >= 8) return;
      mothT = setTimeout(fly, flights ? 12000 : 6000);
    }
    function stopMoth() { clearTimeout(mothT); cancelAnimationFrame(mothRaf); if (moth) moth.classList.remove('flying'); }
    function fly() {
      if (!mapVisible || document.hidden) return;
      var vis = nodes.filter(function (n) { return n.vis && n.shown; });
      if (vis.length < 2) return;
      if (!moth) makeMoth();
      var A = flight ? nodes[flight.b] : vis[(Math.random() * vis.length) | 0], B;
      var tries = 0; do { B = vis[(Math.random() * vis.length) | 0]; tries++; } while ((B === A || Math.hypot(B.dx - A.dx, B.dy - A.dy) * ppu() < 60) && tries < 20);
      if (B === A) return;
      var x0 = A.dx, y0 = A.dy, x1 = B.dx, y1 = B.dy, d = Math.hypot(x1 - x0, y1 - y0);
      var mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - d * .3, t0 = performance.now(), dur = Math.min(6000, 1800 + d * ppu() * 6);
      flight = { a: A.i, b: B.i, pos: { x: x0, y: y0 }, ang: 0 };
      moth.classList.add('on', 'flying'); flights++;
      (function step(t) {
        var p = Math.min(1, (t - t0) / dur), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, q = 1 - e;
        var x = q * q * x0 + 2 * q * e * mx + e * e * x1, y = q * q * y0 + 2 * q * e * my + e * e * y1;
        var wob = Math.sin(t / 90) * 1.5 / ppu();
        flight.ang = Math.max(-25, Math.min(25, (x1 - x0) > 0 ? 12 : -12));
        flight.pos = { x: x, y: y + wob }; positionMoth();
        if (p < 1 && mapVisible) mothRaf = requestAnimationFrame(step);
        else { moth.classList.remove('flying'); flight.ang = 0; positionMoth(); B.el.classList.add('hot'); setTimeout(function () { B.el.classList.remove('hot'); }, 900); idle(); }
      })(t0);
    }

    /* contact sheet: arrows + frame counter */
    var sheet = $('#sheet'), sc = $('#sheet-counter');
    if (sheet) {
      var frames = $$('.sf', sheet);
      var upd = function () {
        var r = sheet.getBoundingClientRect(), a = -1, b = -1;
        frames.forEach(function (f, i) { var fr = f.getBoundingClientRect(); if (fr.right > r.left + 8 && fr.left < r.right - 8) { if (a < 0) a = i; b = i; } });
        if (sc && a > -1) sc.textContent = pad(a + 1) + '–' + pad(b + 1) + ' / ' + pad(frames.length);
      };
      var st; sheet.addEventListener('scroll', function () { clearTimeout(st); st = setTimeout(upd, 60); }, { passive: true });
      $('#sheet-prev').addEventListener('click', function () { sheet.scrollBy({ left: -sheet.clientWidth * .85, behavior: reduced ? 'auto' : 'smooth' }); });
      $('#sheet-next').addEventListener('click', function () { sheet.scrollBy({ left: sheet.clientWidth * .85, behavior: reduced ? 'auto' : 'smooth' }); });
      window.addEventListener('resize', upd); upd();
    }

    view = HOME(); render();
    // test hook for the self-check script
    window.__atlas = { select: select, setField: setField, goTo: goTo, view: function () { return view; }, clusters: function () { return clusters; }, fly: fly };
  })();

  /* ================= VIDEO (round 9: one component for every video on the site) =================
     Markup (static HTML or vfHTML() below), the same for the self-hosted intro film and every YouTube video:
       <div class="vf" data-vf data-yt="<id>" [data-mp4 data-teaser data-poster data-vtt-en data-vtt-zh]>
         .vf-stage   poster (local file or i.ytimg thumbnail), and the silent preview once it runs
         .vf-shield  transparent click layer over the preview (aria-hidden; a click = "Play with sound")
         .vf-corner  "Preview · silent" (only while a preview runs)
         .vf-acts    <button> "Play with sound" + <a target=_blank> "Watch on YouTube ↗" (real controls)
     Preview: starts only while >= 25 % of the player is on screen and the tab is visible; never under
     prefers-reduced-motion or Save-Data (poster only). At most MAXP() previews run at once (2; 1 below 768 px),
     the most visible first. YouTube previews are a muted, looping, control-less youtube-nocookie embed that is
     inserted when needed, paused via the IFrame postMessage API when it leaves the screen or the tab hides, and
     removed after 10 s off screen (or at once when it loses its slot). The self-hosted intro uses its 10 s
     teaser MP4 the same way; round 12: When Green Meets Blue too (data-yt + a local video[data-src] teaser: the teaser
     loops on screen, "Play with sound" loads the full film from YouTube, or opens YouTube on file://). Local teasers
     are outside the 2 / 1 limit, which now counts YouTube iframes only. "Play with sound" swaps in the full player (YouTube: unmuted, controls, autoplay;
     intro: <video controls> with captions in the reading language). */
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  // file:// (double-click): YouTube refuses embeds without a referrer (Error 153), so there the YouTube previews stay
  // thumbnails and "Play with sound" opens the video on YouTube; GitHub Pages / any http(s) server gets the full behaviour
  var ytEmbedOK = location.protocol !== 'file:';
  var noPreview = reduced || saveData || !('IntersectionObserver' in window);
  var MAXP = function () { return window.matchMedia('(max-width: 767px)').matches ? 1 : 2; };
  var YT_HOST = 'https://www.youtube-nocookie.com';
  var VF_UI = {
    play: { en: 'Play with sound', zh: '有聲播放' },
    yt: { en: 'Watch on YouTube', zh: '在 YouTube 觀看' },
    hd: { en: 'Watch in HD on YouTube', zh: '在 YouTube 看高畫質' },
    prev: { en: 'Preview · silent', zh: '預覽｜無聲' }
  };
  function ytIdOf(u) { var m = String(u || '').match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/); return m ? m[1] : (/^[\w-]{11}$/.test(String(u || '')) ? String(u) : ''); }
  function ytSrc(id, preview) {
    var q = preview ? 'autoplay=1&mute=1&loop=1&playlist=' + id + '&controls=0&playsinline=1&modestbranding=1&rel=0&enablejsapi=1&disablekb=1&iv_load_policy=3'
                    : 'autoplay=1&controls=1&playsinline=1&modestbranding=1&rel=0&enablejsapi=1';
    return YT_HOST + '/embed/' + encodeURIComponent(id) + '?' + q + '&hl=' + (lang() === 'zh' ? 'zh-TW' : 'en');
  }
  function ytFrame(id, title) {   // full player (with sound, controls)
    var f = document.createElement('iframe');
    f.src = ytSrc(id, false);
    f.title = title || 'YouTube video';
    f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    f.loading = 'eager';
    return f;
  }
  function ytThumb(img) {
    var host = img.closest('.vf') || img.parentNode;
    var fail = function () {
      var fb = img.getAttribute('data-fallback');
      if (fb && img.getAttribute('src') !== fb) { img.setAttribute('src', fb); return; }
      host.classList.add('vf--noimg');
    };
    // maxresdefault answers with a 120x90 grey stub when a video has no HD thumbnail
    var check = function () { if (img.naturalWidth && img.naturalWidth <= 120) fail(); else if (img.naturalWidth) host.classList.add('vf--img'); };
    img.addEventListener('error', fail);
    img.addEventListener('load', check);
    if (img.complete) { if (!img.naturalWidth) fail(); else check(); }
  }
  /* markup for a YouTube player (used by the talks renderer; the static tiles in index.html are the same markup) */
  var ICON_PLAY_S = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
  function vfHTML(o) {
    var id = esc(o.yt), t = o.title || '', short = o.short || t;
    return '<div class="vf vf--yt' + (o.cls ? ' ' + o.cls : '') + '" data-vf data-yt="' + id + '" data-title="' + esc(t) + '">' +
      '<div class="vf-stage" aria-hidden="true">' +
        '<span class="vf-fallback"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="currentColor" stroke-opacity=".16"><path d="M0 22.5h160M0 45h160M0 67.5h160M40 0v90M80 0v90M120 0v90"/></g><circle cx="80" cy="45" r="26" fill="currentColor" fill-opacity=".1"/></svg><span class="vf-fb-t" lang="en">' + esc(short) + '</span></span>' +
        '<img class="vf-poster yt-thumb" src="https://i.ytimg.com/vi/' + id + '/maxresdefault.jpg" data-fallback="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" alt="" width="1280" height="720" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
      '</div>' +
      '<span class="vf-shield" aria-hidden="true"><svg class="vf-btn" viewBox="0 0 120 120"><circle class="vf-ring" cx="60" cy="60" r="56"/><circle class="vf-disc" cx="60" cy="60" r="46"/><path class="vf-tri" d="M51 40v40l32-20z"/></svg></span>' +
      '<span class="vf-corner mono" aria-hidden="true"><i></i>' + both(VF_UI.prev) + '</span>' +
      '<div class="vf-acts">' +
        '<button type="button" class="vf-act vf-act--play" aria-label="' + esc('Play with sound: ' + t) + '" data-aria-zh="' + esc('有聲播放：' + t) + '">' + ICON_PLAY_S + both(VF_UI.play) + '</button>' +
        '<a class="vf-act vf-act--yt" href="https://youtu.be/' + id + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc('Watch on YouTube (opens a new tab): ' + t) + '" data-aria-zh="' + esc('在 YouTube 觀看（另開新分頁）：' + t) + '">' + both(VF_UI.yt) + ' <span aria-hidden="true">↗</span></a>' +
      '</div></div>';
  }

  /* ---------- the preview scheduler ---------- */
  var VFS = [], vfSeq = 0;
  function ytCmd(f, func) { try { f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: [] }), YT_HOST); } catch (e) {} }
  function prevShow(r) { if (r.live && r.mode === 'preview') r.el.classList.add('vf--on'); }
  function prevStart(r) {
    clearTimeout(r.offT); r.offT = 0;
    if (r.live || (!r.teaser && (!r.yt || !ytEmbedOK))) return;
    r.live = true; r.el.classList.add('vf--live');
    if (r.teaser) {
      var v = r.teaser;
      if (!v.getAttribute('src')) { v.src = v.getAttribute('data-src'); v.preload = 'auto'; }
      v.muted = true;
      var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
      return;
    }
    if (!r.yt || !ytEmbedOK) return;
    if (r.frame) { r.minT = null; ytCmd(r.frame, 'playVideo'); return; }
    var f = document.createElement('iframe');
    f.className = 'vf-prev'; f.src = ytSrc(r.yt, true);
    f.title = (vfTitle(r.el) || 'YouTube') + (root.getAttribute('data-reading') === 'zh' ? '（無聲預覽）' : ' (silent preview)');
    f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    f.setAttribute('tabindex', '-1'); f.setAttribute('aria-hidden', 'true');
    f.addEventListener('load', function () {
      try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: r.id, channel: 'widget' }), YT_HOST); } catch (e) {}
      r.minT = 3;   // no timer fallback: without API messages the poster simply stays (never YouTube's error or start-up screen)
    });
    r.frame = f; r.stage.appendChild(f);
  }
  function prevDrop(r) {
    clearTimeout(r.offT); clearTimeout(r.showT); r.offT = 0;
    if (r.frame) { r.frame.remove(); r.frame = null; }
  }
  function prevStop(r, now) {
    r.el.classList.remove('vf--on');
    if (r.live) {
      r.live = false; r.el.classList.remove('vf--live');
      if (r.teaser) { if (!r.teaser.paused) r.teaser.pause(); }
      else if (r.frame) ytCmd(r.frame, 'pauseVideo');
    }
    if (r.frame) {
      if (now) prevDrop(r);
      else if (!r.offT && !document.hidden) r.offT = setTimeout(function () { prevDrop(r); }, 10000);
    }
  }
  function schedule() {
    if (noPreview) return;
    VFS = VFS.filter(function (r) { if (r.el.isConnected) return true; prevDrop(r); vfIO.unobserve(r.el); return false; });   // static talk cards replaced by the renderer
    var max = MAXP();
    var cands = VFS.filter(function (r) { return r.mode === 'preview' && (r.teaser || (r.yt && ytEmbedOK)) && r.el.isConnected && r.ratio >= .25 && !document.hidden; })
      .sort(function (a, b) { return (b.ratio - a.ratio) || (a.id - b.id); });
    // round 12: self-hosted teasers (intro film, When Green Meets Blue) are local, silent MP4 loops and work on file://;
    // they always play while on screen and do not count against the YouTube preview limit (MAXP applies to iframes only)
    var on = cands.filter(function (r) { return !!r.teaser; }).concat(cands.filter(function (r) { return !r.teaser; }).slice(0, max));
    VFS.forEach(function (r) {
      if (r.mode !== 'preview') return;
      if (on.indexOf(r) > -1) prevStart(r);
      else prevStop(r, r.ratio >= .25 && !document.hidden);   // visible but over the limit: thumbnail at once
    });
  }
  var vfIO = noPreview ? null : new IntersectionObserver(function (es) {
    es.forEach(function (e) { var r = e.target._vf; if (r) r.ratio = e.isIntersecting ? e.intersectionRatio : 0; });
    schedule();
  }, { threshold: [0, .25, .5, .75, 1] });
  document.addEventListener('visibilitychange', schedule);
  var vfRT; window.addEventListener('resize', function () { clearTimeout(vfRT); vfRT = setTimeout(schedule, 200); });
  // YouTube IFrame API messages: reveal the preview only once it has really played for a moment (currentTime past
  // r.minT), so YouTube's own start-up chrome (title bar, big buttons) fades out behind our poster first
  window.addEventListener('message', function (e) {
    if (e.origin !== YT_HOST || typeof e.data !== 'string') return;
    var d; try { d = JSON.parse(e.data); } catch (err) { return; }
    var ct = d && d.info && typeof d.info === 'object' ? d.info.currentTime : undefined;
    if (typeof ct !== 'number') return;
    VFS.forEach(function (r) {
      if (!r.frame || r.frame.contentWindow !== e.source) return;
      if (r.minT === null) r.minT = ct + 1.5;   // resumed after a pause
      r.lastT = ct;
      if (ct >= r.minT && !r.el.classList.contains('vf--on')) { clearTimeout(r.showT); prevShow(r); }
    });
  });

  /* ---------- the intro film: self-hosted, captions in the reading language ---------- */
  var filmPlayer = null;
  function syncCaptions() {
    if (!filmPlayer) return;
    var want = lang() === 'zh' ? 'zh-Hant' : 'en';
    for (var i = 0; i < filmPlayer.textTracks.length; i++) {
      var tt = filmPlayer.textTracks[i];
      if (tt.kind === 'subtitles' || tt.kind === 'captions') tt.mode = tt.language === want ? 'showing' : 'disabled';
    }
  }
  langHooks.push(syncCaptions);
  function mp4Player(vf, title) {
    var player = document.createElement('video');
    player.controls = true; player.playsInline = true; player.preload = 'auto';
    if (vf.getAttribute('data-poster')) player.poster = vf.getAttribute('data-poster');
    player.src = vf.getAttribute('data-mp4');
    // file:// pages are unique origins: Chrome refuses <track> files there (console error), so captions need http(s)
    var canTrack = location.protocol !== 'file:';
    [['data-vtt-en', 'en', 'English'], ['data-vtt-zh', 'zh-Hant', '中文（繁體）']].forEach(function (a) {
      var u = vf.getAttribute(a[0]); if (!u || !canTrack) return;
      var tk = document.createElement('track');
      tk.kind = 'subtitles'; tk.src = u; tk.srclang = a[1]; tk.label = a[2];
      if ((lang() === 'zh') === (a[1] === 'zh-Hant')) tk.default = true;
      player.appendChild(tk);
    });
    if (!canTrack) {
      // file:// fallback: build the two subtitle tracks from the inline cue copy (no network fetch needed)
      try {
        var cueData = JSON.parse(document.getElementById('intro-cues').textContent);
        [['en', 'English'], ['zh-Hant', '中文（繁體）']].forEach(function (a) {
          var tr = player.addTextTrack('subtitles', a[1], a[0]);
          (cueData[a[0]] || []).forEach(function (c) { tr.addCue(new VTTCue(c[0], c[1], c[2])); });
          tr.mode = 'disabled';
        });
      } catch (err) {}
    }
    player.setAttribute('aria-label', title);
    filmPlayer = player;
    player.addEventListener('loadedmetadata', syncCaptions);
    return player;
  }
  function vfPlay(r) {
    if (r.mode === 'full') return;
    if (!r.mp4 && !ytEmbedOK) { window.open('https://youtu.be/' + r.yt, '_blank', 'noopener'); return; }
    var vf = r.el, title = vfTitle(vf), player;
    prevStop(r, true); r.mode = 'full';
    player = r.mp4 ? mp4Player(vf, title) : ytFrame(r.yt, title);
    player.className = 'vf-player';
    $$('.vf-stage, .vf-shield, .vf-corner, .vf-acts', vf).forEach(function (n) { n.remove(); });
    vf.classList.remove('vf--live', 'vf--on'); vf.classList.add('vf--playing');
    vf.appendChild(player);
    if (player.tagName === 'VIDEO') { syncCaptions(); var pp = player.play(); if (pp && pp.catch) pp.catch(function () {}); }
    try { player.focus({ preventScroll: true }); } catch (err) { player.focus(); }
    if (vfIO) vfIO.unobserve(vf);
    schedule();   // the freed preview slot goes to the next visible video
  }
  // round 15: videos with a 中文 title (data-title-zh) name their player/iframe in the reading language
  function vfTitle(el) { return (root.getAttribute('data-reading') === 'zh' && el.getAttribute('data-title-zh')) || el.getAttribute('data-title') || ''; }
  function vfInit(vf) {
    if (vf._vf) return;
    var r = { el: vf, id: vfSeq++, yt: vf.getAttribute('data-yt') || '', mp4: vf.getAttribute('data-mp4') || '', ratio: 0, live: false, mode: 'preview',
      stage: $('.vf-stage', vf) || vf, teaser: $('video[data-src]', vf), frame: null, offT: 0, showT: 0 };
    vf._vf = r; VFS.push(r);
    $$('img.yt-thumb', vf).forEach(ytThumb);
    var btn = $('.vf-act--play', vf), sh = $('.vf-shield', vf);
    if (btn) btn.addEventListener('click', function () { vfPlay(r); });
    if (sh) sh.addEventListener('click', function () { vfPlay(r); });
    if (r.teaser) {
      r.teaser.addEventListener('playing', function () { prevShow(r); });
      if (noPreview) r.teaser.setAttribute('data-still', '');
    }
    if (noPreview) vf.classList.add('vf--still'); else vfIO.observe(vf);
  }
  $$('[data-vf]').forEach(vfInit);
  $$('img.yt-thumb').forEach(function (img) { if (!img.closest('[data-vf]')) ytThumb(img); });

  /* ---------- other silent loops (the moth free-flight research clip): play muted only while on screen ----------
     Not a video link (no sound, no full version), so it is not part of the preview limit above. */
  var loops = $$('video[data-autoloop]').filter(function (v) { return !v.closest('[data-vf]'); });
  function loopPlay(v) {
    if (!v.getAttribute('src')) { v.src = v.getAttribute('data-src'); v.preload = 'auto'; }
    v.muted = true;
    var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
  }
  function loopPause(v) { if (!v.paused) v.pause(); }
  if (loops.length) {
    if (reduced || !('IntersectionObserver' in window)) loops.forEach(function (v) { v.setAttribute('data-still', ''); });
    else {
      var loopIO = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          e.target._vis = e.isIntersecting && e.intersectionRatio >= .25;
          if (e.target._vis && !document.hidden) loopPlay(e.target); else loopPause(e.target);
        });
      }, { threshold: [0, .25, .5] });
      loops.forEach(function (v) {
        v.addEventListener('playing', function () { v.classList.add('is-on'); });
        loopIO.observe(v);
      });
      document.addEventListener('visibilitychange', function () {
        loops.forEach(function (v) { if (!v.isConnected) return; if (document.hidden || !v._vis) loopPause(v); else loopPlay(v); });
      });
    }
  }
  window.__vf = { list: function () { return VFS; }, html: vfHTML, schedule: schedule };

  /* ================= LIGHTBOX: removed (round 15, Ping: "no full-page modal image display") =================
     No image on any page opens an overlay, dialog or new page any more. Talk lead images and talk photos zoom 2×
     in place (see TALK PHOTO ZOOM); research figures keep their tone-to-colour hover. */

  /* ================= TALKS: data-driven cards =================
     Schema (see NOTES.md): { title:{en,zh}, original?, event:{en,zh}|str, date:'YYYY-MM[-DD]', lang:'en'|'zh',
     tag?, video?, clips?:[{id,label:{en,zh}}], poster?, posterAlt?:{en,zh}, photos?:[{src,cap:{en,zh}}],
     speakers?:[...], speakersAffil?:{en,zh},
     round 5: id?, lang may be an array (['zh','en']), langScope?:'event', eventLink?:url|{en,zh},
     sessions?:[{date,time?,place:{en,zh}}], eventShot?:{src,alt:{en,zh}} (a screenshot of the event page, never called a poster),
     photosExpected?:true (shows an "Event photos coming" slot while photos is empty),
     round 6: lang 'mix' = "Mandarin and English (mixed)" / 「中英夾雜」; time?:'14:00–16:00' (adds the weekday to the date line);
     posterRatio?:'16 / 9' (box follows the poster, never crops; default 4 / 5, 1 / 1 in state b),
     round 8: no thumbnails, no lightbox, no zoom badges. Every image is shown whole (never cropped) in a media row
     at a readable height; the row scrolls sideways when it holds more than fits. wh?:[w,h] on poster (posterWh),
     photos[] and eventShot gives the box its ratio before the image loads; photos[].alt?:{en,zh} (else the caption).
     kind:'video' + yt:'<YouTube id>' + label:{en,zh} = a video media card (no date needed, such cards sort after the dated talks).
     round 9: every YouTube link in video / clips[].id / yt becomes the shared video component (muted preview on screen,
     "Play with sound" + "Watch on YouTube ↗"); a recording is the first tile of the media row, clips follow the poster
     and photos. Non-YouTube video URLs keep the plain link (state a placeholder) }.
     round 13: slide?:{src,wh,alt:{en,zh}} = a photo of the title slide, the lead image when there is no poster;
     photos[] thumbnails are not links any more (2× zoom in place, see TALK PHOTO ZOOM).
     Cards are sorted newest first by date.
     State is derived, never stored: (a) video only, (b) no video + poster and/or photos, (c) video + poster. */
  var TALK_UI = {
    tag: { team: { en: 'Team Talk', zh: '團隊演講' }, public: { en: 'Public Talk', zh: '公開演講' }, invited: { en: 'Invited Talk', zh: '受邀演講' } },
    langName: { en: { en: 'English', zh: '英語' }, zh: { en: 'Mandarin', zh: '華語' }, mix: { en: 'Mandarin and English (mixed)', zh: '中英夾雜' } },
    rec: { en: 'Recording', zh: '有錄影' }, norec: { en: 'No recording', zh: '無錄影' },
    poster: { en: 'Poster', zh: '海報' }, photos: { en: 'Photos', zh: '照片' },
    shot: { en: 'Event page · screenshot', zh: '活動網頁截圖' }, shotChip: { en: 'Event page', zh: '活動網頁' },
    evlink: { en: 'Event page', zh: '活動頁面' }, pending: { en: 'Event photos coming', zh: '活動照片待補' },
    watch: { en: 'Watch the talk on YouTube', zh: '在 YouTube 觀看演講' }, recFig: { en: 'Recording · muted preview', zh: '錄影｜靜音預覽' }, enlarge: { en: 'Enlarge poster', zh: '放大海報' }, clip: { en: 'Related clip', zh: '相關影片' }
  };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function both(m, cls) {
    m = m || ''; if (typeof m === 'string') return esc(m);
    return '<span data-lang="en"' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(m.en || '') + '</span><span data-lang="zh" lang="zh-Hant"' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(m.zh || m.en || '') + '</span>';
  }
  var WD = { en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], zh: ['日', '一', '二', '三', '四', '五', '六'] };
  function talkDate(d, time) {
    var p = String(d || '').split('-'); if (!p[0]) return { en: '', zh: '' };
    var y = p[0], mo = p[1] ? +p[1] : 0, dd = p[2] ? +p[2] : 0;
    var r = { en: (mo ? MON[mo - 1] + ' ' : '') + (dd ? dd + ', ' : '') + y, zh: y + '&nbsp;年' + (mo ? ' ' + mo + '&nbsp;月' : '') + (dd ? ' ' + dd + '&nbsp;日' : '') };
    if (time && dd) {   // a dated session with a time: add the weekday, e.g. "Nov 4, 2026 (Wed) · 14:00–16:00"
      var w = new Date(Date.UTC(+y, mo - 1, dd)).getUTCDay();
      r.en += ' (' + WD.en[w] + ') · ' + esc(time); r.zh += '（' + WD.zh[w] + '）' + esc(time);
    }
    return r;
  }
  function talkState(t) { return t.video ? ((t.poster || t.slide) ? 'c' : 'a') : ((t.poster || t.eventShot || (t.photos && t.photos.length)) ? 'b' : 'x'); }
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
  var ICON_SPEECH = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M5 6.3h6M5 8.3h4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>';
  function ratioOf(wh, str, dflt) {
    if (wh && wh[0] && wh[1]) return wh[0] / wh[1];
    if (str) { var m = String(str).split('/'); if (m.length === 2 && +m[1]) return +m[0] / +m[1]; }
    return dflt;
  }
  /* one image, shown whole: the figure box takes the image's ratio, the height comes from CSS (--th) */
  function tkFig(cls, src, wh, r, altEn, altZh, cap, extra) {
    return '<figure class="tk-fig ' + cls + '" style="--r:' + r.toFixed(4) + '">' + (extra || '') +
      '<img src="' + esc(asset(src)) + '" alt="' + esc(altEn) + '" data-alt-zh="' + esc(altZh) + '"' + (wh ? ' width="' + (+wh[0]) + '" height="' + (+wh[1]) + '"' : '') + ' loading="lazy" decoding="async">' +
      (cap ? '<figcaption>' + both(cap) + '</figcaption>' : '') + '</figure>';
  }
  function renderVideoCard(t) {
    var ttl = t.title || { en: '', zh: '' }, te = ttl.en || '', id = ytIdOf(t.yt);
    var lns = [].concat(t.lang || []).map(function (k) { return TALK_UI.langName[k]; }).filter(Boolean);
    return '<article class="tk tk--card tk--video reveal in" data-state="v"' + (t.id ? ' id="' + esc(t.id) + '"' : '') + '>' +
      '<div class="tk-lead tk-lead--video">' + vfHTML({ yt: id, title: te, short: t.short }) + '</div>' +
      '<div class="tk-body">' +
        '<p class="tk-meta mono"><span class="tk-tag">' + both(t.label || { en: 'Video', zh: '影片' }) + '</span></p>' +
        '<h3 lang="en">' + esc(te) + '</h3>' +
        (lns.length ? '<p class="tk-lang">' + ICON_SPEECH + '<span data-lang="en">Language: ' + lns.map(function (x) { return x.en; }).join(', ') + '</span><span data-lang="zh" lang="zh-Hant">語言：' + lns.map(function (x) { return x.zh; }).join('、') + '</span></p>' : '') +
        '<p class="tk-chips"><span class="tk-chip rec">' + both({ en: 'Video', zh: '影片' }) + '</span><span class="tk-chip">YouTube</span></p>' +
        '<div class="tk-actions"><a class="tk-clip" href="https://youtu.be/' + esc(id) + '" target="_blank" rel="noopener noreferrer">' + ICON_PLAY + both(VF_UI.yt) + ' <span aria-hidden="true">↗</span></a></div>' +
      '</div></article>';
  }
  /* round 11 (Ping, 2026-12-02): Talks are compact cards again, all with the same structure:
       1. lead "information image": the poster (or, without a poster, the event-page screenshot, else the first photo),
          shown whole (object-fit: contain) in a fixed box on a subtle surface; the image is a plain link that opens
          the full-size file (poster / photo) or the event page (screenshot) in a new tab. No lightbox.
       2. body: date (+ time), title (+ 中文 original), event, sessions, Language field, speakers, status chips.
       3. footer: a small media row (the recording as a mini video tile of the shared component, or the photos as
          small thumbnails that open the full-size file) and plain text links (YouTube, event page, clips).
     Clips are plain text links now (the MCZ "Animation shown in the talk" is no longer a video tile). */
  var TK_UI = {
    leadPoster: { en: 'Poster', zh: '海報' },
    leadShot: { en: 'Event page · screenshot', zh: '活動網頁截圖' },
    leadSlide: { en: 'Title slide', zh: '標題投影片' },
    leadPhoto: { en: 'Photo', zh: '照片' },
    zoomHint: { en: 'Zoom 2×', zh: '放大 2 倍' },
    noLead: { en: 'No poster', zh: '無海報' },
    recLabel: { en: 'Recording', zh: '錄影' },
    playMini: { en: 'Play', zh: '播放' },
    ytLink: { en: 'Watch on YouTube', zh: '在 YouTube 觀看' }
  };
  var ARROW = ' <span aria-hidden="true">↗</span>';
  function tkLead(t, ttl) {
    var ph = t.photos || [], L = null, sa;
    if (t.poster) L = { cls: 'poster', src: t.poster, wh: t.posterWh, r: ratioOf(t.posterWh, t.posterRatio, .8), href: { en: t.poster, zh: t.poster },
      alt: { en: (t.posterAlt && t.posterAlt.en) || ('Poster for the talk ' + ttl.en), zh: (t.posterAlt && t.posterAlt.zh) || ('「' + (ttl.zh || ttl.en) + '」演講海報') },
      cap: TK_UI.leadPoster, aria: { en: 'Poster, zooms 2× on hover, focus or tap', zh: '海報，滑過、聚焦或點一下放大 2 倍' } };
    else if (t.slide && t.slide.src) {   // round 13: no poster, but a photo of the title slide (NSYSU 2026)
      sa = t.slide.alt || {};
      L = { cls: 'slide', src: t.slide.src, wh: t.slide.wh, r: ratioOf(t.slide.wh, null, 4 / 3), href: { en: t.slide.src, zh: t.slide.src },
        alt: { en: sa.en || ('Title slide of the talk ' + ttl.en), zh: sa.zh || ('「' + (ttl.zh || ttl.en) + '」標題投影片') },
        cap: TK_UI.leadSlide, aria: { en: 'Title slide, zooms 2× on hover, focus or tap', zh: '標題投影片，滑過、聚焦或點一下放大 2 倍' } };
    } else if (t.eventShot && t.eventShot.src) {
      sa = t.eventShot.alt || {};
      var evl = t.eventLink ? (typeof t.eventLink === 'string' ? { en: t.eventLink, zh: t.eventLink } : t.eventLink) : { en: t.eventShot.src, zh: t.eventShot.src };
      L = { cls: 'shot', src: t.eventShot.src, wh: t.eventShot.wh, r: ratioOf(t.eventShot.wh, null, 1.6), href: { en: evl.en, zh: evl.zh || evl.en },
        alt: { en: sa.en || ttl.en, zh: sa.zh || ttl.zh || ttl.en }, cap: TK_UI.leadShot, aria: { en: 'Event page screenshot, zooms 2× on hover, focus or tap', zh: '活動網頁截圖，滑過、聚焦或點一下放大 2 倍' } };
    } else if (ph.length) {
      var p = ph[0], cEn = (p.cap && p.cap.en) || ttl.en, cZh = (p.cap && p.cap.zh) || ttl.zh || ttl.en;
      L = { cls: 'photo', src: p.src, wh: p.wh, r: ratioOf(p.wh, null, 4 / 3), href: { en: p.src, zh: p.src },
        alt: { en: (p.alt && p.alt.en) || cEn, zh: (p.alt && p.alt.zh) || cZh }, cap: TK_UI.leadPhoto, aria: { en: 'Photo, zooms 2× on hover, focus or tap', zh: '照片，滑過、聚焦或點一下放大 2 倍' }, usedPhoto: true };
    }
    if (!L) return { html: '<div class="tk-lead tk-lead--none"><span class="tk-lead-box"><span class="tk-lead-empty">' + both(TK_UI.noLead) + '</span></span><span class="tk-lead-cap mono" aria-hidden="true">&nbsp;</span></div>', usedPhoto: false };
    /* round 15 (Ping): the lead image is not a link any more (no full-size page, no new tab, no overlay). Like the
       footer photos it zooms 2× in place: the image grows inside its own box (the box clips, so the card and the page
       never widen); with a mouse the zoom follows the pointer, with the keyboard arrow keys pan, a tap zooms at the
       tapped point. The event page stays reachable through the "Event page ↗" text link in the footer. */
    return { usedPhoto: !!L.usedPhoto, html:
      '<div class="tk-lead tk-lead--' + L.cls + '" style="--ir:' + Math.max(L.r, .8).toFixed(4) + '">' +
        '<span class="tk-lead-box" tabindex="0" role="img" data-zoom="in"' +
          ' aria-label="' + esc(L.aria.en + ': ' + L.alt.en) + '" data-aria-zh="' + esc(L.aria.zh + '：' + L.alt.zh) + '">' +
          '<img src="' + esc(asset(L.src)) + '" alt="' + esc(L.alt.en) + '" data-alt-zh="' + esc(L.alt.zh) + '"' +
          (L.wh ? ' width="' + (+L.wh[0]) + '" height="' + (+L.wh[1]) + '"' : '') + ' loading="lazy" decoding="async"></span>' +
        '<span class="tk-lead-cap mono" aria-hidden="true">' + both(L.cap) + '<span class="tk-zh-hint">' + both(TK_UI.zoomHint) + '</span></span></div>' };
  }
  /* the recording as a mini tile of the shared video component: silent preview while on screen (same 2 / 1 limit),
     the whole tile is a link to YouTube (new tab), the small "Play" button plays with sound in place (the tile then
     widens to the card width). */
  function tkMiniVideo(id, title) {
    id = esc(id);
    return '<figure class="tk-vfig"><div class="vf vf--yt vf--mini" data-vf data-yt="' + id + '" data-title="' + esc(title) + '">' +
      '<div class="vf-stage" aria-hidden="true">' +
        '<span class="vf-fallback"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="currentColor" stroke-opacity=".16"><path d="M0 22.5h160M0 45h160M0 67.5h160M40 0v90M80 0v90M120 0v90"/></g><circle cx="80" cy="45" r="26" fill="currentColor" fill-opacity=".1"/></svg></span>' +
        '<img class="vf-poster yt-thumb" src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" data-fallback="https://i.ytimg.com/vi/' + id + '/mqdefault.jpg" alt="" width="480" height="360" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
      '</div>' +
      '<div class="vf-acts">' +
        '<a class="vf-tile" href="https://youtu.be/' + id + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc('Watch on YouTube (opens a new tab): ' + title) + '" data-aria-zh="' + esc('在 YouTube 觀看（另開新分頁）：' + title) + '">' +
          '<span class="vf-tile-yt mono" aria-hidden="true">YouTube ↗</span></a>' +
        '<button type="button" class="vf-act vf-act--play vf-act--mini" aria-label="' + esc('Play with sound here: ' + title) + '" data-aria-zh="' + esc('在此有聲播放：' + title) + '">' + ICON_PLAY_S + both(TK_UI.playMini) + '</button>' +
      '</div></div></figure>';
  }
  /* round 13 (Ping): photo thumbnails are no longer links. Hover (fine pointer) or keyboard focus enlarges the photo 2×
     in place; on touch a tap toggles it (tap again / tap elsewhere / Esc returns). No overlay, no new tab, no lightbox.
     Each thumb is focusable (tabindex=0, role=img, aria-label from the caption). Behaviour: "TALK PHOTO ZOOM" below. */
  function tkThumb(p, k, n, ttl) {
    var cEn = (p.cap && p.cap.en) || (ttl.en + ' · ' + TALK_UI.photos.en + ' ' + (k + 1)), cZh = (p.cap && p.cap.zh) || ((ttl.zh || ttl.en) + ' · ' + TALK_UI.photos.zh + ' ' + (k + 1));
    var aEn = (p.alt && p.alt.en) || cEn, aZh = (p.alt && p.alt.zh) || cZh, r = ratioOf(p.wh, null, 4 / 3);
    var lEn = cEn + (aEn !== cEn ? '. ' + aEn : ''), lZh = cZh + (aZh !== cZh ? '。' + aZh : '');
    return '<span class="tk-thumb" tabindex="0" role="img" data-zoom style="--r:' + r.toFixed(4) + '"' +
      ' aria-label="' + esc(lEn) + '" data-aria-zh="' + esc(lZh) + '">' +
      '<img src="' + esc(asset(p.src)) + '" alt="' + esc(aEn) + '" data-alt-zh="' + esc(aZh) + '"' + (p.wh ? ' width="' + (+p.wh[0]) + '" height="' + (+p.wh[1]) + '"' : '') + ' loading="lazy" decoding="async"></span>';
  }
  function renderTalk(t, i, gid) {
    if (t.kind === 'video') return renderVideoCard(t);
    var st = talkState(t), d = talkDate(t.date, t.time), ttl = t.title || { en: 'Untitled', zh: '未命名' };
    var vid = ytIdOf(t.video), lead = tkLead(t, ttl), ph = t.photos || [];
    var thumbs = (lead.usedPhoto ? ph.slice(1) : ph).map(function (p, k) { return tkThumb(p, k + (lead.usedPhoto ? 1 : 0), ph.length, ttl); });
    var strip = '';
    if (vid) strip += tkMiniVideo(vid, ttl.en);
    else if (t.video) strip += '<a class="tk-vph" href="' + esc(t.video) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc('Watch the talk (opens a new tab): ' + ttl.en) + '" data-aria-zh="' + esc('觀看演講（另開新分頁）：' + (ttl.zh || ttl.en)) + '">' + ICON_PLAY + '</a>';
    // round 13: with a recording, the photos get their own row under the video tile + links (tidier footer)
    var photoRow = '';
    if (thumbs.length) { if (vid) photoRow = '<div class="tk-strip tk-strip--photos"><div class="tk-thumbs">' + thumbs.join('') + '</div></div>'; else strip += '<div class="tk-thumbs">' + thumbs.join('') + '</div>'; }
    var tag = TALK_UI.tag[t.tag], lns = [].concat(t.lang || []).map(function (k) { return TALK_UI.langName[k]; }).filter(Boolean);
    var ln = lns.length ? { en: lns.map(function (x) { return x.en; }).join(', '), zh: lns.map(function (x) { return x.zh; }).join('、') } : null;
    var sess = t.sessions && t.sessions.length ? '<ul class="tk-sess">' + t.sessions.map(function (x) {
      var p = String(x.date || '').split('-'), md = p[1] ? (+p[1]) + '/' + (+p[2]) : '';
      return '<li><b class="mono">' + md + '</b>' + (x.time ? '<span class="mono">' + esc(x.time) + '</span>' : '') + both(x.place) + '</li>';
    }).join('') + '</ul>' : '';
    var evl = t.eventLink ? (typeof t.eventLink === 'string' ? { en: t.eventLink, zh: t.eventLink } : t.eventLink) : null;
    var orig = t.original && ttl[t.original] && t.original !== 'en' ? '<p class="tk-orig" data-lang="en" lang="zh-Hant">' + esc(ttl[t.original]) + '</p>' : '';
    var spk = t.speakers && t.speakers.length ? '<p class="tk-spk">' + t.speakers.map(function (n) { return /Wei-?Ping\s+Chan/i.test(n) ? '<b>' + both({ en: n, zh: '詹偉平' }) + '</b>' : esc(n); }).join(' · ') + (t.speakersAffil ? '<span>' + both(t.speakersAffil) + '</span>' : '') + '</p>' : '';
    // plain text links: the recording on YouTube, the event page (reading language), clips
    var links = [];
    if (t.video) links.push('<a class="tk-link tk-link--watch" href="' + esc(t.video) + '" target="_blank" rel="noopener noreferrer">' + both(vid ? TK_UI.ytLink : { en: 'Watch the talk', zh: '觀看演講' }) + ARROW + '</a>');
    if (evl) links.push('<a class="tk-link" href="' + esc(evl.en) + '"' + (evl.zh && evl.zh !== evl.en ? ' data-href-zh="' + esc(evl.zh) + '"' : '') + ' target="_blank" rel="noopener noreferrer">' + both(TALK_UI.evlink) + ARROW + '</a>');
    (t.clips || []).forEach(function (c) { links.push('<a class="tk-link" href="' + esc(c.id) + '" target="_blank" rel="noopener noreferrer">' + both(c.label || TALK_UI.clip) + ARROW + '</a>'); });
    var chips = '<span class="tk-chip ' + (t.video ? 'rec' : 'norec') + '">' + both(t.video ? TALK_UI.rec : TALK_UI.norec) + '</span>' +
      (t.poster ? '<span class="tk-chip">' + both(TALK_UI.poster) + '</span>' : '') +
      (t.eventShot ? '<span class="tk-chip">' + both(TALK_UI.shotChip) + '</span>' : '') +
      (ph.length ? '<span class="tk-chip">' + both(TALK_UI.photos) + ' ' + ph.length + '</span>' : '');
    var foot = (strip || links.length) ? '<div class="tk-foot">' +
      (strip ? '<div class="tk-strip">' + strip + '</div>' : '') +
      (links.length ? '<p class="tk-links">' + (vid ? '<span class="tk-links-h mono">' + both(TK_UI.recLabel) + '</span>' : '') + links.join('') + '</p>' : '') +
      photoRow + '</div>' : '';
    return '<article class="tk tk--card reveal in" data-state="' + st + '"' + (t.id ? ' id="' + esc(t.id) + '"' : '') + '>' +
      lead.html +
      '<div class="tk-body">' +
        '<p class="tk-meta mono">' + (tag ? '<span class="tk-tag">' + both(tag) + '</span>' : '') + '<time datetime="' + esc(t.date || '') + '"><span data-lang="en">' + d.en + '</span><span data-lang="zh" lang="zh-Hant">' + d.zh + '</span></time></p>' +
        '<h3>' + both(ttl) + '</h3>' + orig +
        (t.event ? '<p class="tk-event">' + both(t.event) + '</p>' : '') + sess +
        (ln ? '<p class="tk-lang">' + ICON_SPEECH + '<span data-lang="en">Language: ' + ln.en + '</span><span data-lang="zh" lang="zh-Hant">語言：' + ln.zh + '</span></p>' : '') +
        spk +
        '<p class="tk-chips">' + chips + '</p>' +
      '</div>' + foot + '</article>';
  }
  $$('[data-talks]').forEach(function (box, bi) {
    var src = document.getElementById(box.getAttribute('data-talks')), data;
    try { data = JSON.parse(src.textContent); } catch (e) { return; }
    data = data.map(function (t, i) { return { t: t, i: i }; }).sort(function (a, b) { return String(b.t.date || '').localeCompare(String(a.t.date || '')) || a.i - b.i; }).map(function (x) { return x.t; });   // newest first
    box.innerHTML = box._html = data.map(function (t, i) { return renderTalk(t, i, 'talk' + bi + '-' + i); }).join('');   // _html: source for the static fallback
    box.setAttribute('data-rendered', 'js');
    $$('[data-vf]', box).forEach(vfInit);
  });
  /* ================= TALK PHOTO ZOOM (round 13) =================
     .tk-thumb[data-zoom]: 2× in place. Fine pointer: hover. Keyboard: focus. Touch / pen: tap toggles; tapping
     elsewhere, tapping again or Esc returns. Esc also calms a hovered / focused thumb until the pointer leaves or
     focus moves on. Before each zoom the transform-origin is chosen so the 2× box stays inside the card and the
     viewport (8 px margin) where possible (the card clips with overflow: hidden, so nothing can cause page scroll). */
  (function () {
    var open = null, lastPT = 'mouse';
    function fit(lo, hi, bLo, bHi) {   // origin o so that [2lo - o, 2hi - o] ⊂ [bLo, bHi]; nearest to the centre
      var c = (lo + hi) / 2, oMin = 2 * hi - bHi, oMax = 2 * lo - bLo;
      if (oMin > oMax) return 2 * c - (bLo + bHi) / 2;   // too big for the bounds: centre it
      return Math.min(Math.max(c, oMin), oMax);
    }
    function origin(el) {
      // the untransformed box (offset geometry ignores the element's own transform, so this is right mid-zoom too)
      var op = el.offsetParent || document.body, opr = op.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
      var x0 = opr.left + op.clientLeft + el.offsetLeft, y0 = opr.top + op.clientTop + el.offsetTop;
      var r = { left: x0, right: x0 + w, top: y0, bottom: y0 + h, width: w, height: h };
      var card = el.closest('.tk') || document.body, cr = card.getBoundingClientRect();
      var vw = document.documentElement.clientWidth, vh = window.innerHeight, m = 8;
      var bL = Math.max(cr.left + m, m), bR = Math.min(cr.right - m, vw - m), bT = Math.max(cr.top + m, m), bB = Math.min(cr.bottom - m, vh - m);
      var ox = fit(r.left, r.right, bL, bR), oy = fit(r.top, r.bottom, bT, bB);
      el.style.setProperty('--zo', ((ox - r.left) / (r.width || 1) * 100).toFixed(2) + '% ' + ((oy - r.top) / (r.height || 1) * 100).toFixed(2) + '%');
    }
    /* round 15: data-zoom="in" (talk lead images): the image grows 2× inside its own clipped box. The origin is
       the pointer / tap position (clamped to the box), centre for keyboard focus; arrow keys pan by 10 %. */
    function isIn(el) { return el.getAttribute('data-zoom') === 'in'; }
    function pointAt(el, x, y) {
      var r = el.getBoundingClientRect(), px = Math.min(Math.max((x - r.left) / (r.width || 1), 0), 1), py = Math.min(Math.max((y - r.top) / (r.height || 1), 0), 1);
      el._zx = px * 100; el._zy = py * 100;
      el.style.setProperty('--zo', el._zx.toFixed(1) + '% ' + el._zy.toFixed(1) + '%');
    }
    function centre(el) { el._zx = 50; el._zy = 50; el.style.setProperty('--zo', '50% 50%'); }
    function close() { if (open) { open.classList.remove('is-zoom'); open = null; } }
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var t = e.target.closest && e.target.closest('[data-zoom="in"]');
      if (t) pointAt(t, e.clientX, e.clientY);
    }, { passive: true });
    document.addEventListener('pointerdown', function (e) {
      lastPT = e.pointerType || 'mouse';
      if (open && !open.contains(e.target)) close();
    }, true);
    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest && e.target.closest('[data-zoom]');
      if (t && e.pointerType === 'mouse' && !t.contains(e.relatedTarget)) { t.classList.remove('is-calm'); if (isIn(t)) pointAt(t, e.clientX, e.clientY); else origin(t); }
    });
    document.addEventListener('pointerout', function (e) {
      var t = e.target.closest && e.target.closest('[data-zoom]');
      if (t && !t.contains(e.relatedTarget)) t.classList.remove('is-calm');
    });
    document.addEventListener('focusin', function (e) {
      var t = e.target.closest && e.target.closest('[data-zoom]');
      if (t && isIn(t)) { t.classList.remove('is-calm'); if (!t.matches(':hover')) centre(t); return; }
      if (t) { t.classList.remove('is-calm'); origin(t); requestAnimationFrame(function () { origin(t); }); }   // again after the focus scroll
    });
    document.addEventListener('focusout', function (e) {
      var t = e.target.closest && e.target.closest('[data-zoom]');
      if (t) { t.classList.remove('is-calm'); if (t === open) close(); }
    });
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-zoom]');
      if (!t || lastPT === 'mouse') return;   // mouse: hover does it, a click changes nothing
      if (t === open) { close(); return; }
      close(); if (isIn(t)) pointAt(t, e.clientX, e.clientY); else origin(t); t.classList.remove('is-calm'); t.classList.add('is-zoom'); open = t;
    });
    document.addEventListener('keydown', function (e) {
      var a = document.activeElement, k = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
      if (k && a && a.matches && a.matches('[data-zoom="in"]') && !a.classList.contains('is-calm')) {   // pan the zoomed lead image
        e.preventDefault();
        a._zx = Math.min(Math.max((a._zx == null ? 50 : a._zx) + k[0], 0), 100); a._zy = Math.min(Math.max((a._zy == null ? 50 : a._zy) + k[1], 0), 100);
        a.style.setProperty('--zo', a._zx + '% ' + a._zy + '%'); return;
      }
      if (e.key !== 'Escape' && e.key !== 'Esc') return;
      var hit = false;
      if (open) { close(); hit = true; }
      $$('[data-zoom]').forEach(function (t) { if (t.matches(':hover') || t === document.activeElement) { t.classList.add('is-calm'); hit = true; } });
    });
    window.addEventListener('resize', close);
  })();

  /* media rows that hold more than fits: keyboard-scrollable region + an edge fade that clears at the end */
  function tkRows() {
    $$('[data-tk-row]').forEach(function (r) {
      var over = r.scrollWidth > r.clientWidth + 4;
      r.classList.toggle('is-over', over);
      r.classList.toggle('at-end', !over || r.scrollLeft + r.clientWidth >= r.scrollWidth - 4);
      if (over) { r.tabIndex = 0; r.setAttribute('role', 'region'); } else { r.removeAttribute('tabindex'); r.removeAttribute('role'); }
      if (!r._tkBound) { r._tkBound = true; r.addEventListener('scroll', function () { r.classList.toggle('at-end', r.scrollLeft + r.clientWidth >= r.scrollWidth - 4); }, { passive: true }); }
    });
  }
  tkRows();
  window.addEventListener('resize', function () { clearTimeout(tkRows._t); tkRows._t = setTimeout(tkRows, 120); });
  window.addEventListener('load', tkRows);

  /* ================= RANDOM FIELD PHOTOS (round 8) =================
     Like the live ../../collaborators.html (it shuffles its PHOTOS array on every load), the Collaborations hero
     mosaic and the home Collaborations strip draw a random subset of the same PHOTOS pool on each page load.
     Layout slots ([data-slot]) stay as they are; the static HTML set is the no-JS fallback. Captions are the
     exact PHOTOS captions (EN / 中文; string captions are used for both) and double as alt text.
     (Round 8: the "Original colours" mosaic toggle is gone; photos outside "What I build & discover" are never toned.) */
  var POOL = (window.WPC_COLLAB && window.WPC_COLLAB.PHOTOS) || window.WPC_PHOTOS || null;
  function shuffled(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function capOf(p) { var c = p.caption || ''; return typeof c === 'string' ? { en: c, zh: c } : { en: c.en || '', zh: c.zh || c.en || '' }; }
  function fillSlot(fig, p) {
    var c = capOf(p), src = asset('imgs/web/' + p.photoId + '.jpg'), img = $('img', fig), a = $('a', fig), cap = $('figcaption', fig);
    if (!img) return;
    if (a) { a.href = src; if (a.hasAttribute('data-lb-src')) { a.setAttribute('data-lb-src', src); a.setAttribute('data-lb-cap', c.en); a.setAttribute('data-lb-cap-zh', c.zh); } }
    img.removeAttribute('width'); img.removeAttribute('height'); img.removeAttribute('data-alt-en');
    img.src = src; img.alt = c.en; img.setAttribute('data-alt-zh', c.zh);
    img.style.objectPosition = p.align === 'top' ? '50% 0' : p.align === 'bottom' ? '50% 100%' : '';
    if (cap) cap.innerHTML = '<span class="c" data-lang="en">' + esc(c.en) + '</span><span class="c" data-lang="zh" lang="zh-Hant">' + esc(c.zh) + '</span>';
    fig.setAttribute('data-photo', p.photoId);
  }
  if (POOL && POOL.length) $$('[data-random-photos]').forEach(function (box) {
    var slots = $$('[data-slot]', box), pick = shuffled(POOL.filter(function (p) { return p && p.photoId; })).slice(0, slots.length);
    slots.forEach(function (fig, k) { if (pick[k]) fillSlot(fig, pick[k]); });
    box.setAttribute('data-shuffled', '');
  });

  /* ================= FIELD-PHOTO MARQUEE (round 12) =================
     Collaborations hero ("Spectrum Atlas · From the field") and the home Collaborations block. Same idea as the live
     ../../collaborators.html: the whole PHOTOS pool is shuffled on every load and split into disjoint rows; each row is
     its set twice in a row (the copy is aria-hidden, alt=""), moved by a CSS transform from 0 to -50 %, so the loop is
     seamless; row 2 runs the other way. Hover or keyboard focus on a row pauses it (CSS); a row also pauses while it is
     off screen or the tab is hidden (IntersectionObserver + visibilitychange toggle .mq-row--on). No links, no
     lightbox. Reduced motion (or no IntersectionObserver): no copy, no animation, each row is a plain horizontally
     scrollable strip (tabindex=0, arrow keys scroll it). Without JS the static rows in the HTML behave the same way. */
  function mqItem(p, dup) {
    var c = capOf(p), src = asset('imgs/web/' + p.photoId + '.jpg');
    var pos = p.align === 'top' ? ' style="object-position:50% 0"' : p.align === 'bottom' ? ' style="object-position:50% 100%"' : '';
    return '<li class="mq-item"' + (dup ? ' aria-hidden="true"' : '') + ' data-photo="' + esc(p.photoId) + '"><figure class="mq-fig">' +
      '<span class="mq-img"><img src="' + esc(src) + '" loading="lazy" decoding="async" alt="' + (dup ? '' : esc(c.en) + '" data-alt-zh="' + esc(c.zh)) + '"' + pos + '></span>' +
      '<figcaption><span data-lang="en">' + esc(c.en) + '</span><span data-lang="zh" lang="zh-Hant">' + esc(c.zh) + '</span></figcaption></figure></li>';
  }
  $$('[data-marquee]').forEach(function (box) {
    var rows = $$('.mq-row', box), anim = !reduced && 'IntersectionObserver' in window;
    var all = POOL && POOL.length ? shuffled(POOL.filter(function (p) { return p && p.photoId; })) : null;
    var per = all ? Math.ceil(all.length / rows.length) : 0;
    rows.forEach(function (row, k) {
      var track = $('.mq-track', row), set = all ? shuffled(all.slice(k * per, (k + 1) * per)) : null, n;
      if (set && set.length) {
        track.innerHTML = set.map(function (p) { return mqItem(p, false); }).join('') + (anim ? set.map(function (p) { return mqItem(p, true); }).join('') : '');
        n = set.length;
      } else {
        var items = $$('.mq-item', track); n = items.length;
        if (anim) items.forEach(function (li) { var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); $$('img', c).forEach(function (i) { i.alt = ''; i.removeAttribute('data-alt-zh'); i.removeAttribute('data-alt-en'); }); track.appendChild(c); });
      }
      row.style.setProperty('--mq-dur', Math.max(40, n * 6) + 's');   // ~6 s per photo, whatever the pool size
    });
    box.setAttribute('data-shuffled', '');
    if (!anim) return;
    box.classList.add('mq--anim');
    var upd = function (row) { row.classList.toggle('mq-row--on', !!row._vis && !document.hidden); };
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target._vis = e.isIntersecting; upd(e.target); }); }, { rootMargin: '80px 0px' });
    rows.forEach(function (row) { io.observe(row); });
    document.addEventListener('visibilitychange', function () { rows.forEach(upd); });
  });

  /* ================= EASTER EGG: a moth that lands on a photo corner =================
     After ~9 s without scrolling, a small SVG moth flutters in and perches on the top corner of a
     photo that is fully on screen. Scrolling sends it away. Click it and it flies off (round 14: no fact popup). Off under reduced motion. */
  var perchMoth = null, perchT = 0, perched = null, perchCount = 0;
  function perchInit() {
    if (reduced || isPost || !('IntersectionObserver' in window)) return;
    perchMoth = document.createElement('button');
    perchMoth.type = 'button'; perchMoth.className = 'perch-moth'; perchMoth.tabIndex = -1; perchMoth.setAttribute('aria-hidden', 'true');   // pointer-only bonus; never in the tab order
    perchMoth.innerHTML = '<svg viewBox="-16 -14 32 26" aria-hidden="true"><g class="pw pl"><path d="M0 0C-4 -9 -13 -11 -15 -6C-16 -2 -9 1 0 1Z"/><path d="M0 1C-5 3 -10 7 -8 9C-6 10 -2 6 0 2Z" opacity=".75"/></g><g class="pw pr"><path d="M0 0C4 -9 13 -11 15 -6C16 -2 9 1 0 1Z"/><path d="M0 1C5 3 10 7 8 9C6 10 2 6 0 2Z" opacity=".75"/></g><path class="pb" d="M-1 -3h2v11h-2z"/><path class="pa" d="M-.5 -3C-2 -7 -4 -9 -6 -10M.5 -3C2 -7 4 -9 6 -10" fill="none" stroke-width=".7"/></svg>';
    document.body.appendChild(perchMoth);
    perchMoth.addEventListener('click', function () {
      perchCount++; perchAway();   // round 14: no fact popup; a click just shoos it away
    });
    var kick = function () { perchAway(); clearTimeout(perchT); perchT = setTimeout(perchLand, 9000); };
    window.addEventListener('scroll', kick, { passive: true });
    kick();
  }
  function perchLand() {
    if (document.hidden || root.classList.contains('lb-open')) return;
    var vh = window.innerHeight, vw = window.innerWidth;
    var cands = $$('.perch, .plate-img, .shot img, .mz-tile, .pc-img, .tk-lead-box, .pg-media').filter(function (el) {
      var r = el.getBoundingClientRect(); return r.width > 120 && r.top > 70 && r.top < vh - 160 && r.right < vw - 10 && r.right > 60;
    });
    if (!cands.length) return;
    var el = cands[(Math.random() * cands.length) | 0], r = el.getBoundingClientRect();
    var x = r.right - 22, y = r.top - 9;   // round 13: viewport coords (the moth is position: fixed, so flying off-screen never widens the page)
    perched = el;
    perchMoth.style.transition = 'none';
    perchMoth.style.transform = 'translate(' + (vw + 40) + 'px,' + (y - 120) + 'px) rotate(-20deg)';
    perchMoth.classList.add('on', 'flying'); void perchMoth.offsetWidth;
    perchMoth.style.transition = '';
    perchMoth.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(8deg)';
    setTimeout(function () { if (perched === el) perchMoth.classList.remove('flying'); }, 2300);
  }
  function perchAway() {
    if (!perchMoth || !perched) return;
    perched = null; perchMoth.classList.add('flying');
    perchMoth.style.transform = 'translate(' + (window.innerWidth + 60) + 'px,' + (-80) + 'px) rotate(-25deg)';
    setTimeout(function () { if (!perched) perchMoth.classList.remove('on', 'flying'); }, 1200);
  }
  perchInit();

  /* ================= EASTER EGG: a firefly follows the cursor for a moment (page heroes) ================= */
  $$('.page-hero, .mz-hero').forEach(function (h) {
    if (reduced || !window.matchMedia('(pointer: fine)').matches) return;
    var ff = document.createElement('span'); ff.className = 'ff-follow'; ff.setAttribute('aria-hidden', 'true'); h.appendChild(ff);
    var tx = 0, ty = 0, x = 0, y = 0, raf2 = 0, until = 0, used = 0;
    function step(t) {
      x += (tx - x) * .08; y += (ty - y) * .08;
      ff.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      if (t < until && !document.hidden) raf2 = requestAnimationFrame(step); else { ff.classList.remove('on'); raf2 = 0; }
    }
    h.addEventListener('pointerenter', function (e) {
      if (used >= 3 || raf2) return; used++;
      var r = h.getBoundingClientRect(); x = e.clientX - r.left + 40; y = e.clientY - r.top - 30; tx = x; ty = y;
      ff.classList.add('on'); until = performance.now() + 4200; raf2 = requestAnimationFrame(step);
    });
    h.addEventListener('pointermove', function (e) { var r = h.getBoundingClientRect(); tx = e.clientX - r.left + 18; ty = e.clientY - r.top - 18; });
    h.addEventListener('pointerleave', function () { until = 0; });
  });

  /* ================= ROUND 14: firefly "back to top" (bottom-right corner) =================
     Replaces the "Real fact" corner. A small round button with a glowing firefly appears once the page has
     scrolled more than about one screen. Click / Enter: the firefly flies up out of the button (transform +
     opacity), the page scrolls to the top and focus moves to <main>. Reduced motion: no pulse, no flight,
     instant jump. Real <button>, bilingual aria-label. */
  (function () {
    if (!document.body) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'ff-top'; b.id = 'ff-top';
    b.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><g class="ff-bug"><circle class="ff-glow" cx="20" cy="25" r="9"/>' +
      '<path class="ff-wing" d="M20 18c-4-5-10-5-10-1s5 5 10 3zM20 18c4-5 10-5 10-1s-5 5-10 3z"/>' +
      '<ellipse class="ff-body" cx="20" cy="20.5" rx="2.3" ry="4.2"/><circle class="ff-tail" cx="20" cy="25.5" r="2.7"/>' +
      '<path class="ff-ant" d="M19.3 16.5c-1-2.4-2.4-3.6-4-4.2M20.7 16.5c1-2.4 2.4-3.6 4-4.2"/></g>' +
      '<path class="ff-arrow" d="M15.5 33l4.5-3.5 4.5 3.5"/></svg>' +
      '<span class="ff-tip" aria-hidden="true"><span data-lang="en">Back to top</span><span data-lang="zh" lang="zh-Hant">回到頂端</span></span>';
    document.body.appendChild(b);
    function lbl() { b.setAttribute('aria-label', lang() === 'zh' ? '回到頂端' : 'Back to top'); }
    lbl(); langHooks.push(lbl);
    var shown = false, busy = false;
    function check() {
      var on = (window.scrollY || document.documentElement.scrollTop) > Math.max(600, window.innerHeight * 0.9);
      if (on !== shown) { shown = on; b.classList.toggle('on', on); }
    }
    window.addEventListener('scroll', check, { passive: true }); check();
    b.addEventListener('click', function () {
      if (busy) return; busy = true;
      var target = $('#main') || document.body;
      if (!reduced) b.classList.add('fly');
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      setTimeout(function () { try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); } }, reduced ? 0 : 500);
      setTimeout(function () { b.classList.remove('fly'); busy = false; check(); }, reduced ? 0 : 1100);
    });
  })();

  /* ---------------- init ---------------- */
  setTheme(theme(), false);
  if (!isPost) applyLang(lang(), false); else { syncLinks(); syncCanonical(); updateHead(); }

  /* ---------------- EASTER EGG: console greeting ---------------- */
  try {
    var acc = cssVar('--acc') || '#e6a95a';
    console.log('%c ▁▃▅▇█  Spectrum Atlas · Wei-Ping Chan 詹偉平 \n 11 wavelength channels, a whole drawer at a time', 'font-family:monospace;color:' + acc);
    console.log('%cFig. 0: you, reading the source. Type “ir” for the IR view, click a firefly in the hero, or leave the collaboration map alone for a moment. Say hi: wpchanwork@gmail.com', 'font-family:monospace;color:' + (cssVar('--fg-3') || '#a68f74'));
  } catch (e) {}
})();
