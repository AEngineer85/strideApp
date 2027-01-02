/* ===========================================================================
   STRIDE — timed intervals: choosing one, building one, and running one.
   ---------------------------------------------------------------------------
   TIMED INTERVALS, beside BACK on the "how do you want to work out" step. A
   workout is a list of phases, each with a time, a speed and an incline, and
   groups of phases that go round several times.

   **The belt changes speed by itself in one of these.** None of that is decided
   here: HiitRun.kt says when, and MainActivity how fast and how far. This page
   says what is coming, and has the button that moves on early.

   Workouts are the treadmill's, not one person's. Hiit.kt checks every one
   again when it is saved.

   Ported from 1h8fulkat's fork of STRIDE, whose ramps and NEXT came from
   Scott-Ain's. Loaded after stride-skin.js.
   Chromium 51: no `??`, `?.`, object spread, CSS grid or flex `gap`.
   =========================================================================== */
(function (global) {
  'use strict';

  var STRIDE = global.STRIDE, SKIN = global.STRIDE_SKIN, key = SKIN.key, at = SKIN.at;
  var page = SKIN.page('hiit');
  var KM_PER_MI = 1.609344, LIST_ROWS = 7, EDIT_ROWS = 8;

  var all = [], limits = {}, chosen = '', listPage = 0, sure = false;
  /* The workout being built, which of its rows is selected, and what went wrong. */
  var work = null, sel = 0, problem = '';

  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function load() {
    try { all = JSON.parse(global.Stride.hiitList()); } catch (e) { all = []; }
    try { limits = JSON.parse(global.Stride.boardLimits()); } catch (e) { limits = {}; }
    if (!limits.maxKph) limits = { minKph: 1.6, maxKph: 19, minGrade: -3, maxGrade: 12 };
  }
  function mmss(sec) { return Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2); }
  function nameOf(p, n) { return p.name || 'Phase ' + n; }
  function text(x, y, w, css, html) {
    return '<div class="sk-at" style="left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;' + css + '">' + html + '</div>';
  }
  var ONE_LINE = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';

  /* Every phase in the order it runs, rounds played out, inside what this
     treadmill can do. */
  function play(w) {
    var out = [], t = 0;
    function kph(v) { return clamp(v, limits.minKph, limits.maxKph); }
    function add(p) {
      out.push({ at: t, sec: p.sec, a: kph(p.kph), b: kph(p.end_kph === undefined ? p.kph : p.end_kph), grade: clamp(p.grade, limits.minGrade, limits.maxGrade) });
      t += p.sec;
    }
    w.items.forEach(function (it) {
      if (it.type !== 'group') { add(it); return; }
      for (var r = 0; r < it.rounds; r++) it.phases.forEach(add);
    });
    return { steps: out, sec: t };
  }
  function phases(w) {
    return w.items.reduce(function (l, it) { return l.concat(it.type === 'group' ? it.phases : [it]); }, []);
  }
  function tooFast(w) {
    return phases(w).some(function (p) { return Math.max(p.kph, p.end_kph || 0) > limits.maxKph + .05; });
  }

  /** Speed as the height of each phase, and the incline as a line over it. */
  function chart(w, wide, high) {
    var run = play(w), top = 1, v = SKIN.vars;
    run.steps.forEach(function (s) { top = Math.max(top, s.a, s.b); });
    function x(t) { return (t / run.sec * wide).toFixed(1); }
    function y(k) { return (high - k / top * (high - 6)).toFixed(1); }
    function g(n) { return (high - 4 - (n - limits.minGrade) / (limits.maxGrade - limits.minGrade) * (high - 10)).toFixed(1); }
    var bars = '', line = '', hills = run.steps.some(function (s) { return s.grade; });
    run.steps.forEach(function (s) {
      var gap = wide * s.sec / run.sec > 4 ? 1 : 0;
      bars += 'M' + x(s.at) + ' ' + high + 'V' + y(s.a) + 'L' + (x(s.at + s.sec) - gap) + ' ' + y(s.b) + 'V' + high + 'Z';
      line += (line ? 'L' : 'M') + x(s.at) + ' ' + g(s.grade) + 'H' + x(s.at + s.sec);
    });
    return '<svg width="' + wide + '" height="' + high + '"><path d="' + bars + '" fill="' + v.pace + '"/>' +
      (hills ? '<path d="' + line + '" fill="none" stroke="' + v.ink + '" stroke-width="2"/>' : '') + '</svg>';
  }

  /* ---- choosing ------------------------------------------------------------- */
  function open() {
    load();
    work = null;
    if (!pick()) chosen = (all[0] || {}).id;
    list();
  }
  function pick() { return all.filter(function (w) { return w.id === chosen; })[0]; }

  function list() {
    var w = pick(), pages = Math.max(1, Math.ceil(all.length / LIST_ROWS));
    listPage = clamp(listPage, 0, pages - 1);
    var html = '<div class="sk-title">Timed intervals</div>' +
      '<div class="sk-sub">The belt changes speed by itself. Anyone on this treadmill can use these.</div>' +
      key('data-a="close"', 'CLOSE', 1068, 22, 180, 64);
    all.slice(listPage * LIST_ROWS, (listPage + 1) * LIST_ROWS).forEach(function (o, i) {
      html += '<button class="sk-row" data-w="' + o.id + '" style="' + at(32, 108 + i * 84, 480, 74) + (o.id === chosen ? ';border-width:3px;border-color:var(--on)' : '') + '">' +
        text(20, 22, 320, ONE_LINE + 'font-size:22px;line-height:28px', STRIDE.esc(o.name)) +
        text(350, 22, 106, 'text-align:right;font-size:18px;line-height:28px;color:var(--dim)', Math.round(play(o).sec / 60) + ' min') + '</button>';
    });
    html += key('data-a="new"', 'NEW', 32, 716, pages > 1 ? 200 : 480, 64);
    if (pages > 1) {
      html += key('data-a="up"', 'PREVIOUS', 242, 716, 130, 64, listPage ? '' : 'off') +
        key('data-a="down"', 'MORE', 382, 716, 130, 64, listPage < pages - 1 ? '' : 'off');
    }
    if (w) {
      html += '<div class="sk-card" style="' + at(536, 108, 712, 420) + '">' +
        text(24, 20, 660, ONE_LINE + 'font-size:28px;line-height:36px', STRIDE.esc(w.name)) +
        text(24, 68, 664, '', chart(w, 664, 130)) + summary(w) + '</div>' +
        key('data-a="edit"', 'EDIT', 536, 548, 230, 64) + key('data-a="copy"', 'COPY', 777, 548, 230, 64) +
        key('data-a="' + (w.preset ? 'restore' : 'delete') + '"', sure ? 'SURE?' : w.preset ? 'RESET' : 'DELETE', 1018, 548, 230, 64, sure ? 'red' : '') +
        text(536, 628, 712, 'text-align:center;font-size:17px;line-height:24px;color:var(--dim)',
          tooFast(w) ? 'Some phases are faster than this treadmill goes. They’ll run at ' + STRIDE.spd(limits.maxKph) + ' ' + STRIDE.spdUnit() + '.'
            : 'Clip on the safety key. The belt starts moving as soon as you press BEGIN.') +
        key('data-a="begin"', 'BEGIN', 536, 672, 712, 108, 'on');
    }
    page.show(html);
    page.on('[data-w]', function (el) { chosen = el.getAttribute('data-w'); sure = false; list(); });
    act({
      close: page.close,
      up: function () { listPage--; list(); },
      down: function () { listPage++; list(); },
      'new': function () { edit({ id: '', name: freeName('My workout'), items: [phase('Warm-up', 300, 5), { type: 'group', name: 'Intervals', rounds: 4, phases: [phase('Run', 60, 9), phase('Walk', 90, 5)] }, phase('Cool-down', 180, 4.5)] }); },
      edit: function () { edit(copy(w)); },
      copy: function () { var c = copy(w); c.id = ''; c.preset = null; c.name = freeName(w.name.slice(0, 34)); edit(c); },
      restore: function () { if (!sure) { sure = true; list(); return; } sure = false; global.Stride.hiitRestore(w.id); open(); },
      'delete': function () { if (!sure) { sure = true; list(); return; } sure = false; global.Stride.hiitDelete(w.id); open(); },
      begin: function () { global.Stride.chooseHiit(w.id); }
    });
  }
  /** Wire up whichever of these buttons are on the page and not greyed out. */
  function act(what) {
    page.on('[data-a]', function (el) { if (!el.classList.contains('off')) what[el.getAttribute('data-a')](); });
  }
  function freeName(base) {
    var n = 1, names = all.map(function (w) { return w.name; }), name = base;
    while (names.indexOf(name) >= 0) name = base + ' ' + ++n;
    return name;
  }

  function speeds(p) {
    return STRIDE.spd(p.kph) + (p.end_kph === undefined ? '' : ' to ' + STRIDE.spd(p.end_kph)) + ' ' + STRIDE.spdUnit();
  }
  function facts(p) { return mmss(p.sec) + ' · ' + speeds(p) + (p.grade ? ' · ' + p.grade + '%' : ''); }
  function summary(w) {
    var rows = flat(w), html = '', max = 5;
    rows.slice(0, rows.length > max ? max - 1 : max).forEach(function (r, i) {
      html += text(24 + (r.in ? 24 : 0), 222 + i * 36, 300, ONE_LINE + 'font-size:18px;line-height:30px', STRIDE.esc(r.name)) +
        text(330, 222 + i * 36, 358, 'text-align:right;font-size:18px;line-height:30px;color:var(--dim)', r.group ? r.group.rounds + (r.group.rounds === 1 ? ' round' : ' rounds') : facts(r.phase));
    });
    if (rows.length > max) html += text(24, 222 + (max - 1) * 36, 660, 'font-size:18px;line-height:30px;color:var(--dim)', 'and ' + (rows.length - max + 1) + ' more');
    return html;
  }

  /* ---- building -------------------------------------------------------------
     `flat` is the workout as the list down the left: each row a phase or a
     group, with the array it lives in so it can be moved or taken out. */
  function phase(name, sec, kph) { return { type: 'phase', name: name, sec: sec, kph: kph, grade: 0 }; }
  function flat(w) {
    var out = [], n = 0, g = 0;
    w.items.forEach(function (it, i) {
      if (it.type !== 'group') { out.push({ phase: it, list: w.items, i: i, name: nameOf(it, ++n) }); return; }
      out.push({ group: it, list: w.items, i: i, name: it.name || 'Group ' + (++g) });
      it.phases.forEach(function (p, k) { out.push({ phase: p, list: it.phases, i: k, 'in': it, name: nameOf(p, ++n) }); });
    });
    return out;
  }
  function edit(w) { work = w; sel = 0; problem = ''; sure = false; build(); }

  function build() {
    var rows = flat(work), row, first;
    sel = clamp(sel, 0, rows.length - 1);
    row = rows[sel];
    first = Math.floor(sel / EDIT_ROWS) * EDIT_ROWS;
    var html = '<div class="sk-title" style="width:640px;' + ONE_LINE + '">' + STRIDE.esc(work.name) + '</div>' +
      '<div class="sk-sub">' + (problem ? '<span style="color:var(--heart)">' + STRIDE.esc(problem) + '</span>' : Math.round(play(work).sec / 60) + ' minutes') + '</div>' +
      key('data-a="name"', 'RENAME', 690, 22, 176, 64) + key('data-a="cancel"', 'CANCEL', 880, 22, 176, 64) + key('data-a="save"', 'SAVE', 1070, 22, 178, 64, 'on');
    rows.slice(first, first + EDIT_ROWS).forEach(function (r, i) {
      var x = r.in ? 64 : 32;
      html += '<button class="sk-row" data-r="' + (first + i) + '" style="' + at(x, 108 + i * 66, 552 - x, 58) + (first + i === sel ? ';border-width:3px;border-color:var(--on)' : '') + '">' +
        text(16, 14, 190, ONE_LINE + 'font-size:19px;line-height:26px', STRIDE.esc(r.name)) +
        text(200, 14, 552 - x - 220, 'text-align:right;white-space:nowrap;font-size:16px;line-height:26px;color:var(--dim)',
          r.group ? r.group.rounds + (r.group.rounds === 1 ? ' round' : ' rounds') : facts(r.phase)) + '</button>';
    });
    if (rows.length > EDIT_ROWS) {
      html += key('data-a="up"', 'PREVIOUS', 32, 642, 254, 58, first ? '' : 'off') +
        key('data-a="down"', 'MORE', 298, 642, 254, 58, first + EDIT_ROWS < rows.length ? '' : 'off');
    }
    html += key('data-a="addPhase"', 'ADD PHASE', 32, 716, 254, 64) + key('data-a="addGroup"', 'ADD ROUNDS', 298, 716, 254, 64);

    html += '<div class="sk-card" style="' + at(576, 108, 672, 592) + '">' +
      text(24, 26, 420, ONE_LINE + 'font-size:28px;line-height:40px', STRIDE.esc(row.name)) + '</div>' + key('data-a="part"', 'RENAME', 1054, 122, 176, 64);
    if (row.group) {
      html += setter('Rounds', row.group.rounds, '', 'rounds', [-5, -1, 1, 5], 0) +
        text(600, 330, 620, 'font-size:20px;line-height:30px;color:var(--dim)', 'Everything indented under this runs that many times before the workout moves on.');
    } else {
      var p = row.phase, mi = STRIDE.mi();
      html += setter('Time', mmss(p.sec), '', 'sec', [-30, -5, 5, 30], 0) +
        setter('Speed', STRIDE.spd(p.kph), STRIDE.spdUnit(), 'kph', [-1, -.1, .1, 1], 1) +
        setter('Incline', p.grade, '%', 'grade', [-1, -.5, .5, 1], 2) +
        (p.end_kph === undefined
          ? key('data-a="ramp"', 'CHANGE SPEED GRADUALLY', 600, 528, 624, 64)
          : setter('Speed at the end', STRIDE.spd(p.end_kph), STRIDE.spdUnit(), 'end_kph', [-1, -.1, .1, 1], 3) +
            key('data-a="flat"', 'KEEP ONE SPEED', 600, 624, 624, 58));
    }
    html += key('data-a="earlier"', 'MOVE UP', 576, 716, 214, 64, row.i ? '' : 'off') +
      key('data-a="later"', 'MOVE DOWN', 805, 716, 214, 64, row.i < row.list.length - 1 ? '' : 'off') +
      key('data-a="remove"', 'REMOVE', 1034, 716, 214, 64, row.list.length > 1 ? '' : 'off');
    page.show(html);

    page.on('[data-r]', function (el) { sel = +el.getAttribute('data-r'); build(); });
    page.on('[data-v]', function (el) { change(row, el.getAttribute('data-v'), +el.getAttribute('data-by')); build(); });
    function move(by) {
      var it = row.list.splice(row.i, 1)[0];
      row.list.splice(row.i + by, 0, it);
      select(it);
    }
    act({
      name: function () { type(work.name, 40, function (v) { if (v) work.name = v; build(); }); },
      part: function () { var o = row.group || row.phase; type(o.name, 24, function (v) { o.name = v; build(); }); },
      cancel: function () { open(); },
      save: save,
      up: function () { sel = first - EDIT_ROWS; build(); },
      down: function () { sel = first + EDIT_ROWS; build(); },
      addPhase: function () {
        var n = row.group ? phase('Run', 60, 8) : copy(row.phase);
        if (row.group) row.group.phases.push(n); else row.list.splice(row.i + 1, 0, n);
        select(n);
      },
      addGroup: function () {
        var g = { type: 'group', name: 'Intervals', rounds: 4, phases: [phase('Run', 60, 9), phase('Walk', 90, 5)] };
        work.items.splice(work.items.indexOf(row['in'] || row.group || row.phase) + 1, 0, g);
        select(g);
      },
      ramp: function () { row.phase.end_kph = row.phase.kph; build(); },
      flat: function () { delete row.phase.end_kph; build(); },
      earlier: function () { move(-1); },
      later: function () { move(1); },
      remove: function () { row.list.splice(row.i, 1); build(); }
    });
  }
  function select(it) {
    flat(work).forEach(function (r, i) { if ((r.group || r.phase) === it) sel = i; });
    build();
  }
  /** One value, with two sizes of step either side of it. */
  function setter(label, value, unit, what, steps, line) {
    var y = 196 + line * 102;
    return text(600, y, 300, 'font-size:17px;color:var(--dim)', label) +
      steps.map(function (n, i) {
        return key('data-v="' + what + '" data-by="' + n + '"', (n < 0 ? '−' : '+') + Math.abs(n), i < 2 ? 600 + i * 104 : 1024 + (i - 2) * 104, y + 26, 96, 64);
      }).join('') +
      '<div class="sk-num sk-at" style="left:808px;top:' + (y + 34) + 'px;width:208px;text-align:center;font-size:38px;line-height:48px">' + value + (unit ? '<small style="font-size:17px">' + unit + '</small>' : '') + '</div>';
  }
  /* Speeds step in the unit on show, so 0.1 mph is 0.1 mph, and stay inside
     what the treadmill reports. Kotlin checks again. */
  function change(row, what, by) {
    var o = row.group || row.phase, k = STRIDE.mi() ? KM_PER_MI : 1;
    problem = '';
    if (what === 'rounds') o.rounds = clamp(o.rounds + by, 1, 50);
    else if (what === 'sec') o.sec = clamp(o.sec + by, 5, 3600);
    else if (what === 'grade') o.grade = clamp(Math.round((o.grade + by) * 2) / 2, limits.minGrade, limits.maxGrade);
    else o[what] = +clamp(Math.round((o[what] / k + by) * 10) / 10 * k, limits.minKph, limits.maxKph).toFixed(3);
  }
  function save() {
    var r = { ok: false, error: 'That didn’t save. Try again.' };
    try { r = JSON.parse(global.Stride.hiitSave(JSON.stringify(work))); } catch (e) { /* says so below */ }
    if (!r.ok) { problem = 'Not saved: ' + r.error; build(); return; }
    chosen = r.id;
    load();
    all.forEach(function (w, i) { if (w.id === chosen) listPage = Math.floor(i / LIST_ROWS); });
    work = null;
    list();
  }

  /* ---- typing a name --------------------------------------------------------
     The console never shows Android's keyboard; stride-settings.js says why. */
  function type(value, max, done) {
    var rows = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM-'];
    var html = '<div class="sk-title">Name</div><div class="sk-card sk-num" style="' + at(140, 120, 1000, 90) + ';font-size:40px;line-height:56px"><span data-t="1"></span><span style="color:var(--on)">|</span></div>';
    rows.forEach(function (r, y) {
      r.split('').forEach(function (c, i) {
        html += key('data-c="' + c + '"', c, 640 - r.length * 50 + i * 100, 250 + y * 88, 90, 78);
      });
    });
    html += key('data-c=" "', 'SPACE', 340, 602, 590, 78) + key('data-a="del"', 'DELETE', 140, 602, 190, 78) + key('data-a="done"', 'DONE', 940, 602, 200, 78, 'on');
    page.show(html);
    function draw() { page.find('[data-t]').textContent = value; }
    page.on('[data-c]', function (el) {
      var c = el.getAttribute('data-c');
      /* A capital to start each word, and small letters after it. */
      if (value.length < max) value += value && value.slice(-1) !== ' ' ? c.toLowerCase() : c;
      draw();
    });
    act({ del: function () { value = value.slice(0, -1); draw(); }, done: function () { done(value.trim()); } });
    draw();
  }

  SKIN.button({ label: 'TIMED INTERVALS', when: function () { return true; }, press: open });

  /* ---- while it runs -------------------------------------------------------- */
  var up = false;
  function next() { global.Stride.hiitNext(); }

  function draw(raw) {
    var h = raw.mode === 'running' ? raw.hiit : null;
    if (!h) { if (up) { SKIN.note(''); SKIN.liveKey(''); } up = false; return; }
    up = true;
    /* The belt is about to change speed by itself, so the last seconds say to
       what. The phase's own clock is already on the screen. */
    var soon = h.left <= 10, to = STRIDE.spd(h.kph) + ' ' + STRIDE.spdUnit();
    SKIN.note(!h.next ? (soon ? 'Ending in ' + h.left + ' s' : 'Last phase')
      : soon ? to + ' in ' + h.left + ' s' : 'Next: ' + to + ', ' + h.next, soon ? 'warn' : '');
    SKIN.liveKey(h.next ? 'NEXT PHASE' : 'FINISH', next);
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
