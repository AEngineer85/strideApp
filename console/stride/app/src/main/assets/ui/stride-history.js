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
  /* Which state of the console it was opened in, and closes on leaving. */
  var mode = '', openedIn = '';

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
    openedIn = mode;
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
    var vo2 = walks.filter(function (w) { return w.vo2max > 0 && w.startedAt; }).slice(0, 30).reverse();
    html += vo2.length
      ? weeksCard(32, 108, 420, 236) + totalsCard(32, 356, 420, 216) + vo2Card(vo2, 32, 584, 420, 196)
      : weeksCard(32, 108, 420, 330) + totalsCard(32, 454, 420, 326);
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
    on('[data-w]', function (el) { openWalk(walks[+el.getAttribute('data-w')]); });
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
      return '<div style="display:flex;justify-content:space-between;align-items:flex-end;height:' + Math.floor((h - 34) / 3) + 'px;padding-bottom:' + (h > 300 ? 12 : 2) + 'px">' +
        '<div><div class="sk-k">' + name + '</div><div class="sk-num"' + (h > 300 ? '' : ' style="font-size:26px;line-height:32px"') + '>' + STRIDE.km(t.distance || 0, 1) + '<small>' + STRIDE.distUnit() + '</small></div></div>' +
        '<div style="text-align:right;color:var(--dim);font-size:16px;line-height:23px">' + count(t.runs || 0) + '<br>' + STRIDE.mmss(t.elapsed || 0) + '</div></div>';
    }
    return '<div class="sk-card" style="' + SKIN.at(x, y, w, h) + '">' +
      line('THIS WEEK', week) + line('LAST 30 DAYS', data.month) + line('EVERYTHING HERE', data.total) + '</div>';
  }

  /* One point for each workout that gave an estimate, oldest first. */
  function vo2Card(list, x, y, w, h) {
    var W = w - 42, H = h - 92, lo = 999, hi = 0, out = '', last = list[list.length - 1], pts;
    list.forEach(function (v) { lo = Math.min(lo, v.vo2max); hi = Math.max(hi, v.vo2max); });
    lo = Math.floor(lo - 1); hi = Math.ceil(hi + 1);
    pts = list.map(function (v, i) {
      return [list.length > 1 ? 34 + (W - 42) * i / (list.length - 1) : W / 2, 6 + (H - 12) * (hi - v.vo2max) / (hi - lo)];
    });
    [[hi, 6], [lo, H - 6]].forEach(function (g) {
      out += '<rect x="28" y="' + g[1] + '" width="' + (W - 28) + '" height="1" style="fill:var(--rule);opacity:.5"/>' +
        '<text x="20" y="' + (g[1] + 5) + '" text-anchor="end" style="font-size:13px;fill:var(--dim)">' + g[0] + '</text>';
    });
    out += line(pts, 'on', 2.5);
    pts.forEach(function (p, i) { out += dot(p, 'on', i === pts.length - 1 ? 5 : 3); });
    return '<div class="sk-card" style="' + SKIN.at(x, y, w, h) + '"><div class="sk-k">VO2 MAX, ESTIMATED</div>' +
      '<div class="sk-at sk-num" style="right:20px;top:10px;font-size:26px">' + last.vo2max.toFixed(1) + '</div>' +
      '<svg width="' + W + '" height="' + H + '" style="margin-top:26px">' + out + '</svg></div>';
  }
  function line(pts, ink, wide) {
    return pts.length < 2 ? '' : '<polyline points="' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') +
      '" style="fill:none;stroke:var(--' + ink + ');stroke-width:' + wide + ';stroke-linejoin:round;stroke-linecap:round"/>';
  }
  function dot(p, ink, r) {
    return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r + '" style="fill:var(--' + ink + ')"/>';
  }

  /* ---- one workout ----------------------------------------------------------- */
  function tiles(w) {
    return [
      ['TIME', STRIDE.mmss(w.elapsed), ''],
      ['DISTANCE', STRIDE.km(w.distance), STRIDE.distUnit()],
      ['CALORIES', STRIDE.nf(w.calories), 'kcal'],
      ['CLIMBED', up(w.climbM), upUnit()],
      ['DESCENDED', up(w.descentM || 0), upUnit()],
      ['AVERAGE SPEED', STRIDE.spd(w.avgSpeed), STRIDE.spdUnit()],
      ['TOP SPEED', STRIDE.spd(w.maxSpeed), STRIDE.spdUnit()],
      ['STEEPEST', (w.maxIncline || 0).toFixed(1), '%'],
      ['AVERAGE HEART RATE', w.avgPulse || '—', w.avgPulse ? 'bpm' : ''],
      ['PEAK HEART RATE', w.maxPulse || '—', w.maxPulse ? 'bpm' : '']
    ];
  }

  function card(x, y, w, h, title, inside) {
    return '<div class="sk-card" style="' + SKIN.at(x, y, w, h) + '"><div class="sk-k">' + title + '</div>' + inside + '</div>';
  }
  function quiet(text) {
    return '<div style="margin-top:12px;font-size:17px;line-height:25px;color:var(--dim)">' + text + '</div>';
  }

  /* Heart rate and speed on one clock, in a strip each: they share no scale. */
  function graph(d, x, y, w, h) {
    var S = d.samples, W = w - 42, zones = STRIDE.zoneRows(d.zoneSecs || []), H = h - (zones.length ? 112 : 54);
    var end = S.length ? S[S.length - 1][0] : 0, hr = S.filter(function (p) { return p[1] > 0; });
    if (end < 30) return card(x, y, w, h, 'HEART RATE AND SPEED', quiet('This workout was too short to draw.'));
    var L = 44, R = W - 6, split = hr.length ? Math.round(H * .6) : 0, out = '';
    function X(t) { return L + (R - L) * t / end; }
    function axis(y0, y1, top, low, ink) {
      [[top, y0], [low, y1]].forEach(function (g) {
        out += '<rect x="' + L + '" y="' + g[1] + '" width="' + (R - L) + '" height="1" style="fill:var(--rule);opacity:.5"/>' +
          '<text x="' + (L - 8) + '" y="' + (g[1] + 5) + '" text-anchor="end" style="font-size:13px;fill:var(--dim)">' + g[0] + '</text>';
      });
    }
    if (hr.length) {
      var lo = 999, hi = 0;
      hr.forEach(function (p) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
      lo = Math.floor(lo / 10) * 10; hi = Math.max(lo + 20, Math.ceil(hi / 10) * 10);
      axis(8, split - 16, hi, lo);
      /* A strap that went quiet leaves a gap, not a line drawn across it. */
      var run = [];
      S.concat([[0, 0]]).forEach(function (p) {
        if (p[1] > 0) { run.push([X(p[0]), 8 + (split - 24) * (hi - p[1]) / (hi - lo)]); return; }
        out += run.length === 1 ? dot(run[0], 'red', 2) : line(run, 'heart', 2.5);
        run = [];
      });
    }
    var top = 0;
    S.forEach(function (p) { top = Math.max(top, +STRIDE.spd(p[2], 2)); });
    top = Math.max(2, Math.ceil(top));
    var y0 = split + 8, y1 = H - 22;
    axis(y0, y1, top, 0);
    out += line(S.map(function (p) { return [X(p[0]), y0 + (y1 - y0) * (top - STRIDE.spd(p[2], 2)) / top]; }), 'pace', 2.5);
    var gap = [1, 2, 5, 10, 15, 30].filter(function (m) { return end / 60 / m <= 8; })[0] || 60;
    for (var m = 0; m * 60 <= end; m += gap)
      out += '<text x="' + X(m * 60).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle" style="font-size:13px;fill:var(--dim)">' + m + ' min</text>';
    if (d.runSec < end - 20 && d.runSec > 0)
      out += '<rect x="' + X(d.runSec).toFixed(1) + '" y="0" width="1" height="' + y1 + '" style="fill:var(--ink);opacity:.6"/>' +
        '<text x="' + (X(d.runSec) - 6).toFixed(1) + '" y="' + (y1 - 6) + '" text-anchor="end" style="font-size:13px;fill:var(--dim)">cool-down</text>';
    function key(ink, name) { return '<i style="display:inline-block;width:18px;height:4px;border-radius:2px;margin:0 8px 3px 0;background:var(--' + ink + ')"></i>' + name; }
    var html = '<svg width="' + W + '" height="' + H + '" style="margin-top:10px">' + out + '</svg>';
    if (zones.length) {
      html += '<div style="display:flex;height:12px;margin-top:10px;border-radius:6px;overflow:hidden">' + zones.map(function (z) {
        return '<div style="flex:' + z.secs + ' 1 0%;background:' + z.colour + '"></div>'; }).join('') + '</div>' +
        '<div style="display:flex;justify-content:space-between;margin-top:8px;font-size:14px;white-space:nowrap">' + zones.map(function (z) {
        return '<span><i style="display:inline-block;width:10px;height:10px;border-radius:5px;margin-right:6px;background:' + z.colour + '"></i>' +
          z.name + ' ' + STRIDE.mmss(z.secs) + '</span>'; }).join('') + '</div>';
    }
    return card(x, y, w, h, (hr.length ? key('heart', 'HEART RATE, BPM') + ' &nbsp; &nbsp; ' : '') + key('pace', 'SPEED, ' + STRIDE.spdUnit().toUpperCase()), html);
  }

  function splitsCard(d, x, y, w, h) {
    var rows = STRIDE.mi() ? d.splitsMi : d.splitsKm, unit = STRIDE.mi() ? 1609.344 : 1000, fast = 1e9;
    if (!rows.length) return card(x, y, w, h, 'SPLITS', quiet('Nothing to split.'));
    var fit = Math.floor((h - 92) / 30), pages = Math.ceil(rows.length / fit);
    if (splitPage >= pages) splitPage = 0;
    rows.forEach(function (r) { if (r[2] >= unit * .99) fast = Math.min(fast, r[1]); });
    function cells(a, css) {
      var wide = [18, 22, 20, 18, 22];
      return '<div style="display:flex;height:30px;line-height:30px;' + css + '">' + a.map(function (t, i) {
        return '<span style="width:' + wide[i] + '%;text-align:' + (i ? 'right' : 'left') + '">' + t + '</span>'; }).join('') + '</div>';
    }
    return '<div class="sk-card" data-h="splits" style="' + SKIN.at(x, y, w, h) + '"><div class="sk-k">SPLITS' +
      (pages > 1 ? '<span style="float:right">' + (splitPage + 1) + ' of ' + pages + ', tap for more</span>' : rows.length > 2 ? '<span style="float:right;letter-spacing:0">Fastest in colour</span>' : '') + '</div>' +
      '<div style="margin-top:12px">' + cells([STRIDE.distUnit(), 'time', 'pace', 'bpm', 'climb, ' + upUnit()], 'font-size:14px;color:var(--dim)') +
      rows.slice(splitPage * fit, (splitPage + 1) * fit).map(function (r) {
        var whole = r[2] >= unit * .99;
        return cells([whole ? r[0] : (r[2] / unit).toFixed(2), STRIDE.mmss(r[1]), STRIDE.mmss(r[1] * unit / r[2]), r[3] || '—', up(r[4] || 0)],
          'font-size:18px;border-top:1px solid var(--line)' + (whole && r[1] === fast && rows.length > 2 ? ';color:var(--pace)' : whole ? '' : ';color:var(--dim)'));
      }).join('') + '</div></div>';
  }

  function recoveryCard(d, x, y, w, h) {
    var R = d.recovery;
    /* The strap may miss the very second asked for; a few either side will do. */
    function near(t) {
      var best = null;
      R.forEach(function (p) { if (Math.abs(p[0] - t) <= 5 && (!best || Math.abs(p[0] - t) < Math.abs(best[0] - t))) best = p; });
      return best && best[1];
    }
    var from = near(0), one = near(60), two = near(120);
    if (!from || !one) return card(x, y, w, h, 'RECOVERY', quiet('Cool down for a minute or more with a strap on to see how fast your heart rate falls.'));
    function fell(to, when) {
      return '<div style="flex:1"><div class="sk-num" style="font-size:34px">' + (to ? (to > from ? '+' : '') + (to - from || '0') : '—') +
        '<small>bpm</small></div><div style="font-size:15px;color:var(--dim)">' + when + '</div></div>';
    }
    return card(x, y, w, h, 'RECOVERY FROM ' + from + ' BPM',
      '<div style="display:flex;margin-top:14px">' + fell(one, 'after 1 minute') + fell(two, 'after 2 minutes') + '</div>');
  }

  function fitnessCard(d, x, y, w, h) {
    return card(x, y, w, h, 'VO2 MAX, ESTIMATED', d.vo2max > 0
      ? '<div class="sk-num" style="margin-top:14px;font-size:34px">' + d.vo2max.toFixed(1) + '<small>ml/kg/min</small></div>' +
        '<div style="font-size:15px;color:var(--dim)">From this workout alone. Watch the trend.</div>'
      : quiet(d.vo2why === 'rest' ? 'Add your age and resting heart rate in Settings to get an estimate.'
        : 'Needs 10 steady minutes at a moderate heart rate or above.'));
  }

  /**
   * @param back  what the button says, and where it goes
   */
  var splitPage = 0;
  function detail(w, d, label, back) {
    var html = '<div class="sk-title">' + STRIDE.esc(nameOf(w)) + '</div>' +
      '<div class="sk-sub">' + STRIDE.esc([w.who || 'Guest', dayOf(w), timeOf(w)].filter(Boolean).join(' · ')) + '</div>' +
      button('back', label, 1068, 22, 180);
    tiles(w).forEach(function (t, i) {
      html += '<div class="sk-card" style="padding:12px 18px;' + SKIN.at(32 + (i % 5) * 245, 106 + Math.floor(i / 5) * 102, i % 5 === 4 ? 236 : 229, 90) + '">' +
        '<div class="sk-k" style="font-size:13px;letter-spacing:.04em">' + t[0] + '</div>' +
        '<div class="sk-num" style="margin-top:6px">' + t[1] + (t[2] ? '<small>' + t[2] + '</small>' : '') + '</div></div>';
    });
    if (d) html += graph(d, 32, 310, 780, 322) + recoveryCard(d, 32, 644, 384, 136) + fitnessCard(d, 428, 644, 384, 136) +
      splitsCard(d, 828, 310, 420, 470);
    else html += '<div class="sk-at" style="left:240px;top:470px;width:800px;text-align:center;font-size:20px;line-height:30px;color:var(--dim)">' +
      'There are no splits or graphs for this one. STRIDE wasn’t keeping them yet.</div>';
    show(html);
    on('[data-h=back]', back);
    on('[data-h=splits]', function () { splitPage++; detail(w, d, label, back); });
  }

  function openWalk(w) {
    var d = null;
    splitPage = 0;
    try { d = JSON.parse(global.Stride.runDetail(who, w.id || '') || 'null'); } catch (e) {}
    detail(w, d, 'BACK', list);
  }

  /** The workout just finished, from its summary. */
  function openLast() {
    var last = null;
    try { last = JSON.parse(global.Stride.lastRun() || 'null'); } catch (e) {}
    if (!last) return;
    splitPage = 0;
    detail(last.walk, last.detail, 'CLOSE', close);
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
    SKIN.corner(doc.getElementById('scSummary') || doc.getElementById('screenSummary'), 'DETAILS', openLast);
    global.render = function (raw) {
      if (raw) mode = raw.mode;
      if (isOpen() && mode !== openedIn) close();
      return draw.apply(this, arguments);
    };
  });

  global.STRIDE_HISTORY = { open: open, close: close };
})(window);
