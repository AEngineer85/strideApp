/* ===========================================================================
   STRIDE — your past workouts, shared by every interface.
   ---------------------------------------------------------------------------
   Opened from HISTORY beside BACK once a person is picked. A list of their
   workouts, the distance covered each week, and any one workout opened up.

   Ported from 1h8fulkat's fork of STRIDE, where it was one screen in one
   interface; redrawn here to take on the look of whichever is in use.

   Reads the console's own record and nothing else, and closes itself if a
   workout starts by any means, because the live screen has to be the one you
   can see when the belt is moving.

   Chromium 51: no `??`, `?.`, object spread, CSS grid or flex `gap`.
   =========================================================================== */
(function (global) {
  'use strict';

  var STRIDE = global.STRIDE, SKIN = global.STRIDE_SKIN, doc = global.document;
  var ROWS = 7;
  var root = null, who = '', data = null, page = 0;

  /* ---- words --------------------------------------------------------------- */
  function date(ms, opts) { return new Date(ms).toLocaleDateString([], opts); }
  function dayOf(w) {
    if (!w.startedAt) return 'Date not known';
    var o = { weekday: 'short', day: 'numeric', month: 'short' };
    if (Date.now() - w.startedAt > 300 * 86400000) o = { day: 'numeric', month: 'short', year: 'numeric' };
    return date(w.startedAt, o);
  }
  function timeOf(w) {
    return w.startedAt ? new Date(w.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  }
  function nameOf(w) { return w.plan || 'Manual workout'; }
  function up(m) { return STRIDE.nf(Math.round(m * (STRIDE.mi() ? 3.28084 : 1))); }
  function upUnit() { return STRIDE.mi() ? 'ft' : 'm'; }
  function count(n) { return STRIDE.nf(n) + (n === 1 ? ' workout' : ' workouts'); }

  /* ---- the page ------------------------------------------------------------- */
  function show(html) {
    if (!root) root = SKIN.sheet('history');
    root.innerHTML = html;
    root.classList.add('show');
  }
  function close() {
    if (root) { root.classList.remove('show'); root.innerHTML = ''; }
    data = null;
  }
  function isOpen() { return !!root && root.classList.contains('show'); }
  function on(sel, fn) {
    var els = root.querySelectorAll(sel);
    for (var i = 0; i < els.length; i++) STRIDE.tap(els[i], fn.bind(null, els[i]));
  }

  function open(name) {
    who = name;
    page = 0;
    try { data = JSON.parse(global.Stride.history(name)); } catch (e) { data = null; }
    if (!data) data = { walks: [], weeks: [], total: {}, month: {} };
    list();
  }

  function button(id, label, x, y, w, more) {
    return '<button class="sk-btn' + (more || '') + '" data-h="' + id + '" style="' + SKIN.at(x, y, w, 64) + '">' + label + '</button>';
  }

  function list() {
    var walks = data.walks, pages = Math.max(1, Math.ceil(walks.length / ROWS));
    page = Math.max(0, Math.min(page, pages - 1));
    var html = '<div class="sk-title">' + STRIDE.esc(who) + '</div>' +
      '<div class="sk-sub">' + (walks.length ? count(walks.length) + ' on this treadmill' : 'No workouts yet') + '</div>' +
      button('close', 'CLOSE', 1068, 22, 180);
    if (!walks.length) {
      html += '<div class="sk-at" style="left:240px;top:330px;width:800px;text-align:center;font-size:24px;line-height:36px">' +
        'Your workouts will show up here once you’ve done one of 3 minutes and 300 metres or more.</div>';
      show(html);
      on('[data-h=close]', close);
      return;
    }
    html += weeksCard(32, 108, 420, 330) + totalsCard(32, 454, 420, 326);
    walks.slice(page * ROWS, (page + 1) * ROWS).forEach(function (w, i) {
      html += row(w, page * ROWS + i, 476, 108 + i * 84, 772);
    });
    if (pages > 1) {
      html += button('newer', 'NEWER', 476, 716, 200, page ? '' : ' off') +
        '<div class="sk-at" style="left:676px;top:736px;width:372px;text-align:center;color:var(--dim)">' + (page + 1) + ' of ' + pages + '</div>' +
        button('older', 'OLDER', 1048, 716, 200, page < pages - 1 ? '' : ' off');
    }
    show(html);
    on('[data-h=close]', close);
    on('[data-h=newer]', function () { page--; list(); });
    on('[data-h=older]', function () { page++; list(); });
    on('[data-w]', function (el) { detail(walks[+el.getAttribute('data-w')]); });
  }

  function cell(x, w, big, unit, small) {
    return '<span class="sk-at" style="left:' + x + 'px;top:9px;width:' + w + 'px;text-align:right">' +
      '<span class="sk-num" style="display:block;font-size:25px;line-height:32px">' + big + (unit ? '<small>' + unit + '</small>' : '') + '</span>' +
      '<span style="display:block;font-size:14px;color:var(--dim)">' + small + '</span></span>';
  }
  function row(w, i, x, y, wide) {
    return '<button class="sk-row" data-w="' + i + '" style="' + SKIN.at(x, y, wide, 74) + '">' +
      '<span class="sk-at" style="left:20px;top:12px;width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:21px">' + STRIDE.esc(dayOf(w)) + '</span>' +
      '<span class="sk-at" style="left:20px;top:42px;width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;color:var(--dim)">' + STRIDE.esc(nameOf(w)) + '</span>' +
      cell(270, 120, STRIDE.km(w.distance), STRIDE.distUnit(), 'distance') +
      cell(390, 110, STRIDE.mmss(w.elapsed), '', 'time') +
      cell(500, 130, STRIDE.spd(w.avgSpeed), STRIDE.spdUnit(), 'average') +
      cell(630, 120, w.avgPulse ? String(w.avgPulse) : '—', w.avgPulse ? 'bpm' : '', 'heart rate') + '</button>';
  }

  /* Distance a week, oldest first, this week in the interface's accent. */
  function weeksCard(x, y, w, h) {
    var weeks = data.weeks, top = 0, W = w - 42, H = h - 66, base = H - 24, out = '';
    weeks.forEach(function (k) { top = Math.max(top, k.distance); });
    var step = W / Math.max(1, weeks.length), bar = Math.min(28, step - 6);
    weeks.forEach(function (k, i) {
      var mid = step * (i + .5), tall = top ? (base - 24) * k.distance / top : 0, now = i === weeks.length - 1;
      if (tall > 0) {
        tall = Math.max(3, tall);
        out += '<rect x="' + (mid - bar / 2).toFixed(1) + '" y="' + (base - tall).toFixed(1) + '" width="' + bar.toFixed(1) + '" height="' + tall.toFixed(1) +
          '" rx="3" style="fill:var(--' + (now ? 'on' : 'dim') + ')' + (now ? '' : ';opacity:.55') + '"/>' +
          '<text x="' + mid.toFixed(1) + '" y="' + (base - tall - 7).toFixed(1) + '" text-anchor="middle" style="font-size:13px;fill:var(--ink)">' + STRIDE.km(k.distance, 1) + '</text>';
      }
      if (now || (i % 3 === 0 && i < weeks.length - 2))
        out += '<text x="' + Math.min(W - (now ? 34 : 0), Math.max(24, mid)).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle" style="font-size:13px;fill:var(--dim)">' +
          (now ? 'This week' : STRIDE.esc(date(k.start, { day: 'numeric', month: 'short' }))) + '</text>';
    });
    out += '<rect x="0" y="' + base + '" width="' + W + '" height="1" style="fill:var(--rule)"/>';
    return '<div class="sk-card" style="' + SKIN.at(x, y, w, h) + '"><div class="sk-k">DISTANCE EACH WEEK, ' + STRIDE.distUnit().toUpperCase() + '</div>' +
      '<svg width="' + W + '" height="' + H + '" style="margin-top:12px">' + out + '</svg></div>';
  }

  function totalsCard(x, y, w, h) {
    var week = data.weeks[data.weeks.length - 1] || {};
    function line(name, t) {
      return '<div style="display:flex;justify-content:space-between;align-items:flex-end;height:' + Math.floor((h - 46) / 3) + 'px;padding-bottom:12px">' +
        '<div><div class="sk-k">' + name + '</div><div class="sk-num">' + STRIDE.km(t.distance || 0, 1) + '<small>' + STRIDE.distUnit() + '</small></div></div>' +
        '<div style="text-align:right;color:var(--dim);font-size:16px;line-height:23px">' + count(t.runs || 0) + '<br>' + STRIDE.mmss(t.elapsed || 0) + '</div></div>';
    }
    return '<div class="sk-card" style="' + SKIN.at(x, y, w, h) + '">' +
      line('THIS WEEK', week) + line('LAST 30 DAYS', data.month) + line('EVERYTHING HERE', data.total) + '</div>';
  }

  /* ---- one workout ----------------------------------------------------------- */
  function tiles(w) {
    var t = [
      ['TIME', STRIDE.mmss(w.elapsed), ''],
      ['DISTANCE', STRIDE.km(w.distance), STRIDE.distUnit()],
      ['CALORIES', STRIDE.nf(w.calories), 'kcal'],
      ['CLIMBED', up(w.climbM), upUnit()],
      ['DESCENDED', up(w.descentM || 0), upUnit()],
      ['AVERAGE SPEED', STRIDE.spd(w.avgSpeed), STRIDE.spdUnit()],
      ['TOP SPEED', STRIDE.spd(w.maxSpeed), STRIDE.spdUnit()],
      ['STEEPEST', w.maxIncline.toFixed(1), '%'],
      ['AVERAGE HEART RATE', w.avgPulse || '—', w.avgPulse ? 'bpm' : ''],
      ['PEAK HEART RATE', w.maxPulse || '—', w.maxPulse ? 'bpm' : '']
    ];
    return t;
  }
  function detail(w) {
    var html = '<div class="sk-title">' + STRIDE.esc(nameOf(w)) + '</div>' +
      '<div class="sk-sub">' + STRIDE.esc(who + ' · ' + dayOf(w) + (timeOf(w) ? ' · ' + timeOf(w) : '')) + '</div>' +
      button('back', 'BACK', 1068, 22, 180);
    tiles(w).forEach(function (t, i) {
      html += '<div class="sk-card" style="' + SKIN.at(32 + (i % 5) * 245, 132 + Math.floor(i / 5) * 150, 229, 130) + '">' +
        '<div class="sk-k" style="font-size:13px;letter-spacing:.04em">' + t[0] + '</div>' +
        '<div class="sk-num" style="margin-top:16px;font-size:38px;line-height:46px">' + t[1] + (t[2] ? '<small>' + t[2] + '</small>' : '') + '</div></div>';
    });
    show(html);
    on('[data-h=back]', list);
  }

  SKIN.button({
    label: 'HISTORY',
    /* A guest's workouts are never kept, so there is nothing to open. */
    when: function (name) { return STRIDE.people().some(function (p) { return p.name === name; }); },
    press: open
  });

  /* A workout can begin from somewhere other than this glass. */
  doc.addEventListener('DOMContentLoaded', function () {
    var draw = global.render;
    global.render = function (raw) {
      if (isOpen() && raw && raw.mode !== 'welcome') close();
      return draw.apply(this, arguments);
    };
  });

  global.STRIDE_HISTORY = { open: open, close: close };
})(window);
