/* Paper pages and lists: one silent clip at a time, the guess, the comic, 2x zoom in place. Loaded before main.js. */
(function () {
  'use strict';
  var root = document.documentElement, base = root.getAttribute('data-root') || '';
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var save = !!(navigator.connection && navigator.connection.saveData);

  /* On this computer only (local preview): play the full film from the untracked _archive folder until it is on YouTube. */
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) $$('[data-localfilm]').forEach(function (v) {
    v.setAttribute('data-mp4', base + '_archive/' + encodeURIComponent(v.getAttribute('data-localfilm')));
    v.classList.remove('vf--soon');
  });

  /* Stills that come alive: the one under the pointer, or else the one nearest the middle of the screen. */
  var peeks = $$('[data-peek]').map(function (el) { return { el: el, v: el.querySelector('video'), seen: false }; }).filter(function (p) { return p.v; });
  var live = null, hover = null, tick = 0;
  function set(p) {
    if (p === live) return;
    if (live) { live.v.pause(); live.el.classList.remove('is-live'); }
    live = p;
    if (!p) return;
    if (!p.v.getAttribute('src')) p.v.src = p.v.getAttribute('data-src');
    p.v.muted = true;
    var r = p.v.play(); if (r && r.catch) r.catch(function () {});
  }
  function pick() {
    tick = 0;
    if (document.hidden) return set(null);
    if (hover) return set(hover);
    var mid = window.innerHeight / 2, best = null, d = window.innerHeight * .32;
    peeks.forEach(function (p) {
      if (!p.seen) return;
      var r = p.el.getBoundingClientRect(), x = Math.abs(r.top + r.height / 2 - mid);
      if (x < d - 1) { d = x; best = p; }
    });
    set(best);
  }
  function soon() { if (!tick) tick = setTimeout(pick, 140); }
  if (peeks.length && !reduced && !save && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { peeks.forEach(function (p) { if (p.el === e.target) p.seen = e.isIntersecting; }); }); soon();
    }, { threshold: .4 });
    peeks.forEach(function (p) {
      io.observe(p.el);
      p.v.addEventListener('playing', function () { if (p === live) p.el.classList.add('is-live'); });
      p.el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = p; soon(); } });
      p.el.addEventListener('pointerleave', function () { if (hover === p) { hover = null; soon(); } });
    });
    window.addEventListener('scroll', soon, { passive: true });
    document.addEventListener('visibilitychange', soon);
  }

  /* The guess */
  $$('[data-quiz]').forEach(function (q) {
    q.addEventListener('click', function (e) {
      var o = e.target.closest('.qz-o'); if (!o || q.classList.contains('done')) return;
      o.classList.add('picked'); q.classList.add('done');
      $$('.qz-o', q).forEach(function (b) { b.setAttribute('aria-disabled', 'true'); });
    });
  });

  /* The comic */
  $$('[data-comic]').forEach(function (c) {
    var t = c.querySelector('.cm-t'), n = c.querySelector('.cm-n'), bs = $$('.cm-b', c), tot = t.children.length;
    function at() { return Math.round(t.scrollLeft / (t.clientWidth + 16)); }
    function upd() { var i = at(); n.textContent = (i + 1) + ' / ' + tot; bs[0].disabled = i <= 0; bs[1].disabled = i >= tot - 1; }
    function go(d) { calm(); t.scrollTo({ left: (at() + d) * (t.clientWidth + 16), behavior: reduced ? 'auto' : 'smooth' }); }
    bs.forEach(function (b) { b.addEventListener('click', function () { go(+b.getAttribute('data-d')); }); });
    t.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { go(1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); } });
    t.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); upd();
  });

  /* Zoom 2x in place: click or tap, move to look around, click again or Esc to leave */
  var z = null, moved = 0, sx = 0, sy = 0;
  function calm() { if (z) { z.classList.remove('is-zoom'); z.setAttribute('aria-pressed', 'false'); z = null; } }
  function aim(el, x, y) {
    var r = el.getBoundingClientRect(), f = function (v) { return (Math.min(Math.max(v, 0), 1) * 100).toFixed(1) + '%'; };
    el.style.setProperty('--zo', f((x - r.left) / r.width) + ' ' + f((y - r.top) / r.height));
  }
  $$('[data-zm]').forEach(function (el) {
    el.addEventListener('pointerdown', function (e) { moved = 0; sx = e.clientX; sy = e.clientY; });
    el.addEventListener('pointermove', function (e) {
      if (z !== el) return;
      moved = Math.max(moved, Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy));
      aim(el, e.clientX, e.clientY);
    });
    el.addEventListener('click', function (e) {
      if (z === el) { if (e.detail && moved > 12 && e.pointerType !== 'mouse') return; calm(); return; }
      calm();
      if (e.detail) aim(el, e.clientX, e.clientY); else el.style.setProperty('--zo', '50% 50%');
      z = el; el.classList.add('is-zoom'); el.setAttribute('aria-pressed', 'true');
    });
    el.addEventListener('blur', function () { if (z === el) calm(); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') calm(); });
})();
