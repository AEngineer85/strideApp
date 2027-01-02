/* ===========================================================================
   STRIDE — the belt is moving and should not be.
   ---------------------------------------------------------------------------
   Covers everything, sleep screen included, while `runawayKph` is above zero,
   and goes when the belt does stop. There is nothing on it to press: STRIDE is
   already telling the belt to stop five times a second, and what is left to do
   is done with the safety key and not with this glass.

   The safety-key notice shows instead once the key is out, because by then the
   motor is off.

   Ported from 1h8fulkat's fork of STRIDE. Loaded after stride-skin.js.
   Chromium 51: no `??`, `?.`, object spread, CSS grid or flex `gap`.
   =========================================================================== */
(function (global) {
  'use strict';

  var STRIDE = global.STRIDE, doc = global.document, root = null, speed = null;

  function build() {
    root = global.STRIDE_SKIN.sheet('alarm');
    /* Above Settings, which is at 9000 and is where an update is run from. */
    root.style.zIndex = 10000;
    root.innerHTML =
      '<div style="position:absolute;left:40px;top:40px;width:1200px;height:720px;border:4px solid var(--red);border-radius:var(--r);' +
      'background:var(--redBg);color:var(--redInk);text-align:center">' +
      '<div style="margin-top:84px;font-size:62px;line-height:76px;font-weight:var(--bold)">The belt is still moving</div>' +
      '<div class="sk-num" style="margin-top:36px;font-size:150px;line-height:160px"><span data-a="n"></span>' +
      '<span data-a="u" style="font-size:44px;margin-left:16px;font-family:var(--font);letter-spacing:0"></span></div>' +
      '<div style="margin-top:36px;font-size:46px;line-height:58px">Pull the safety key, then step off.</div>' +
      '<div style="margin-top:26px;font-size:24px;line-height:36px">STRIDE is telling it to stop.<br>If it keeps going, switch the treadmill off at the wall.</div></div>';
    speed = root.querySelector('[data-a=n]');
  }

  function draw(raw) {
    var up = raw.runawayKph > 0 && !raw.dmk;
    if (!root) { if (!up) return; build(); }
    root.classList.toggle('show', up);
    if (!up) return;
    speed.textContent = STRIDE.spd(raw.runawayKph);
    root.querySelector('[data-a=u]').textContent = STRIDE.spdUnit();
  }

  doc.addEventListener('DOMContentLoaded', function () {
    var render = global.render;
    global.render = function (raw) {
      /* First, so nothing that goes wrong in drawing a screen can keep it off. */
      if (raw) draw(raw);
      return render.apply(this, arguments);
    };
  });
})(window);
