/* ===========================================================================
   STRIDE — racing your best time on a route.
   ---------------------------------------------------------------------------
   One line on the workout screen: how far ahead of your best you are, or how
   far behind. The summary's line comes from Kotlin with the achievements.

   Ported from 1h8fulkat's fork of STRIDE. Loaded after stride-skin.js.
   Chromium 51: no `??`, `?.`, object spread, CSS grid or flex `gap`.
   =========================================================================== */
(function (global) {
  'use strict';

  var up = false;

  function clock(sec) {
    var s = Math.abs(sec), m = Math.floor(s / 60);
    return m ? m + ':' + ('0' + s % 60).slice(-2) : s + ' s';
  }

  function draw(raw) {
    var d = raw.mode === 'running' ? raw.routeBestDelta : null;
    if (d === null || d === undefined) {
      if (up) global.STRIDE_SKIN.note('');
      up = false;
      return;
    }
    up = true;
    global.STRIDE_SKIN.note(d === 0 ? 'Level with your best' : clock(d) + (d < 0 ? ' ahead of best' : ' behind best'),
      d < 0 ? 'good' : d > 0 ? 'warn' : '');
  }

  global.document.addEventListener('DOMContentLoaded', function () {
    var render = global.render;
    global.render = function (raw) {
      var out = render.apply(this, arguments);
      if (raw) draw(raw);
      return out;
    };
  });
})(window);
