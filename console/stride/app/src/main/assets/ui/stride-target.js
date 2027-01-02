/* ===========================================================================
   STRIDE — a manual run that ends itself.
   ---------------------------------------------------------------------------
   SET A TARGET, beside BACK on the "how do you want to work out" step: a time,
   a distance or a time of day. When it is met the console starts the ordinary
   cool-down. What is left shows on the workout screen until then.

   Nothing here decides when to slow down. RunTarget.kt does.

   Ported from 1h8fulkat's fork of STRIDE. Loaded after stride-skin.js.
   Chromium 51: no `??`, `?.`, object spread, CSS grid or flex `gap`.
   =========================================================================== */
(function (global) {
  'use strict';

  var STRIDE = global.STRIDE, SKIN = global.STRIDE_SKIN, key = SKIN.key;
  var page = SKIN.page('target');

  /* Seconds, metres, and a time of day in epoch ms. `steps` are in minutes,
     in tenths of a kilometre or mile, and in minutes. */
  var KINDS = {
    time:     { label: 'TIME',        steps: [-5, -1, 1, 5] },
    distance: { label: 'DISTANCE',    steps: [-10, -1, 1, 10] },
    clock:    { label: 'TIME OF DAY', steps: [-30, -5, 5, 30] }
  };
  var kind = 'time', minutes = 30, tenths = 50, endsAt = 0;

  function unitM() { return STRIDE.mi() ? 1609.344 : 1000; }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function hhmm(ms) {
    var t = new Date(ms), h = t.getHours(), m = ':' + ('0' + t.getMinutes()).slice(-2), day = false;
    try { day = JSON.parse(global.Stride.settingsJson()).clock_24; } catch (e) { /* a desktop browser */ }
    return day ? h + m : (h % 12 || 12) + m + (h < 12 ? ' AM' : ' PM');
  }
  function mmss(sec) {
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = ('0' + sec % 60).slice(-2);
    return h ? h + ':' + ('0' + m).slice(-2) + ':' + s : m + ':' + s;
  }

  /* At least five minutes off, on a five-minute mark, and inside a day. */
  var FIVE = 300000;
  function keepClock() {
    var first = Math.ceil((Date.now() + FIVE) / FIVE) * FIVE;
    endsAt = clamp(endsAt || first + 5 * FIVE, first, first + 23 * 3600000);
  }

  function step(n) {
    if (kind === 'time') minutes = clamp(minutes + n, 1, 300);
    else if (kind === 'distance') tenths = clamp(tenths + n, 1, 500);
    else endsAt += n * 60000;
    draw();
  }

  function draw() {
    if (kind === 'clock') keepClock();
    var k = KINDS[kind], big, unit = '', says, signs = k.steps.map(function (n) {
      var v = kind === 'distance' ? Math.abs(n) / 10 : Math.abs(n);
      return (n < 0 ? '\u2212' : '+') + v;
    });
    if (kind === 'time') { big = minutes; unit = 'min'; }
    else if (kind === 'distance') { big = (tenths / 10).toFixed(1); unit = STRIDE.distUnit(); }
    else big = hhmm(endsAt);
    says = kind === 'clock' ? 'Your cool-down starts at ' + hhmm(endsAt) + ', even if you’re still warming up.'
      : 'It counts from the end of your warm-up. Then your cool-down starts by itself.';

    var html = '<div class="sk-title">Set a target</div><div class="sk-sub">A manual run that cools you down by itself.</div>' +
      key('data-t="close"', 'CLOSE', 1068, 22, 180, 64);
    ['time', 'distance', 'clock'].forEach(function (id, i) {
      html += key('data-k="' + id + '"', KINDS[id].label, 194 + i * 304, 132, 284, 76, id === kind ? 'on' : '');
    });
    html += '<div class="sk-card" style="' + SKIN.at(194, 240, 892, 300) + '">' +
      '<div class="sk-num" style="position:absolute;left:0;right:0;top:34px;text-align:center;font-size:110px;line-height:124px">' + big + (unit ? '<small style="font-size:34px;margin-left:12px">' + unit + '</small>' : '') + '</div>' +
      '</div>';
    signs.forEach(function (label, i) {
      html += key('data-n="' + k.steps[i] + '"', label, 234 + i * 206, 420, 194, 88);
    });
    html += '<div class="sk-at" style="left:0;top:566px;width:1280px;text-align:center;font-size:22px">' + says + '</div>' +
      '<div class="sk-at" style="left:0;top:602px;width:1280px;text-align:center;font-size:18px;color:var(--dim)">Clip on the safety key. The belt starts moving as soon as you press BEGIN.</div>' +
      key('data-t="begin"', 'BEGIN', 440, 660, 400, 100, 'on');
    page.show(html);
    page.on('[data-t=close]', page.close);
    page.on('[data-t=begin]', begin);
    page.on('[data-k]', function (el) { kind = el.getAttribute('data-k'); draw(); });
    page.on('[data-n]', function (el) { step(+el.getAttribute('data-n')); });
  }

  function begin() {
    if (kind === 'clock' && endsAt <= Date.now()) { draw(); return; }
    global.Stride.chooseTarget(kind, kind === 'time' ? minutes * 60
      : kind === 'distance' ? tenths / 10 * unitM() : endsAt);
  }

  SKIN.button({ label: 'SET A TARGET', when: function () { return true; }, press: draw });

  /* ---- what is left, on the workout screen ---------------------------------- */
  var up = false;

  function left(raw) {
    var n = raw.targetLeft;
    if (raw.target !== 'distance') return mmss(Math.round(n));
    return STRIDE.mi() ? (n / 1609.344).toFixed(2) + ' mi' : n < 1000 ? Math.round(n) + ' m' : (n / 1000).toFixed(2) + ' km';
  }

  function note(raw) {
    var on = !!raw.target && (raw.mode === 'running' || raw.mode === 'warmup');
    if (!on) { if (up) SKIN.note(''); up = false; return; }
    up = true;
    /* The belt is about to slow down by itself, so say so first. */
    var soon = raw.targetLeft <= (raw.target === 'distance' ? 80 : 30) && (raw.mode === 'running' || raw.target === 'clock');
    SKIN.note(soon ? 'Cool-down in ' + left(raw) : left(raw) + ' to go', soon ? 'warn' : '');
  }

  global.document.addEventListener('DOMContentLoaded', function () {
    var render = global.render;
    global.render = function (raw) {
      var out = render.apply(this, arguments);
      if (raw) note(raw);
      return out;
    };
  });
})(window);
