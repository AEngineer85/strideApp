/* ===========================================================================
   STRIDE — the interval workout's screen, shared by every interface.
   ---------------------------------------------------------------------------
   Rest and Interval, each with a speed slider, an incline slider and a button.
   **Only the button moves the treadmill.** A slider sets a section up and never
   calls the bridge, including in the section the belt is running now: its
   button then offers the change, and the belt holds what it has until pressed.

   One screen rather than seven for the reason settings is one: the copy nobody
   opens is the copy that goes wrong, and this one moves a belt. Unlike settings
   it takes on the look of the interface it is in, from THEMES below.

   It lies over the interface's own live screen and covers every state between
   the welcome screen and the summary. It sits below the safety-key and board
   notices (z-index 50 and up in every interface), which still own the glass.

   Loaded after the interface's own script, whose window.render and window.coach
   it wraps. Chromium 51: no `??`, `?.`, object spread, CSS grid or flex `gap`.
   =========================================================================== */
(function (global) {
  'use strict';

  var STRIDE = global.STRIDE, doc = global.document;

  /* ---- the seven looks ----------------------------------------------------
     vars   CSS custom properties for the sheet below
     css    what custom properties cannot say
     `inc` and `spd` mark incline and speed wherever they appear, chart included.
     `on` is the section the belt is in; `edit` a change waiting to be pressed. */
  var THEMES = {
    original: { vars: {
      bg: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'1280\' height=\'60\'%3E%3Cpath d=\'M0 0H1280V56H1026L990 28H792L764 56H516L488 28H290L254 56H0Z\' fill=\'%2312274f\' opacity=\'.5\'/%3E%3Cpath d=\'M0 56H254L290 28H488L516 56H764L792 28H990L1026 56H1280\' fill=\'none\' stroke=\'%233d6fa8\' stroke-width=\'1.5\'/%3E%3C/svg%3E") 0 0 no-repeat,radial-gradient(ellipse 900px 520px at 50% 44%,rgba(28,58,140,.55) 0%,rgba(10,21,51,.25) 45%,transparent 72%) #050b1f',
      font: '"Helvetica Neue",Arial,sans-serif', light: 300, bold: 400,
      ink: '#eaf0ff', dim: '#8fa3d4', inc: '#39e0ff', spd: '#ff9d3c',
      panel: 'linear-gradient(180deg,rgba(30,60,116,.5),rgba(12,26,62,.62))', line: '#34629c', r: '14px',
      key: 'linear-gradient(180deg,rgba(38,74,132,.62),rgba(16,34,78,.72))', keyLine: '#3f78b8', keyInk: '#eaf0ff',
      on: '#5dff9b', onBg: 'linear-gradient(180deg,rgba(28,112,84,.7),rgba(12,60,56,.78))', onInk: '#5dff9b',
      editBg: 'linear-gradient(180deg,rgba(138,78,20,.78),rgba(74,40,14,.85))', edit: '#ffb05c', editInk: '#ffe2c0',
      redBg: 'linear-gradient(180deg,rgba(112,28,52,.72),rgba(64,16,38,.8))', red: '#ff5c7a', redInk: '#ff9aab',
      slot: '#17305f', knob: '#eaf0ff', chart: 'rgba(14,31,69,.75)', rule: '#3d6fa8', band: 'rgba(110,160,255,.18)' },
      css: '.iv-k{text-transform:uppercase}.iv-btn[data-iv=lead]{background:var(--onBg);border-color:var(--on);color:var(--onInk)}.iv-btn[data-iv=lead]:before,.iv-btn[data-iv=lead]:after{background:#7dffb0}.iv-btn{box-shadow:inset 0 0 26px rgba(80,170,255,.1)}.iv-btn:before,.iv-btn:after{content:"";position:absolute;left:34%;right:34%;height:3px;border-radius:2px;background:#5fe3ff;box-shadow:0 0 9px rgba(95,227,255,.9)}' +
        '.iv-btn:before{top:-2px}.iv-btn:after{bottom:-2px}.iv-btn.on:before,.iv-btn.on:after{background:#7dffb0}' +
        '.iv-btn.edit:before,.iv-btn.edit:after{background:#ffb05c}.iv-btn.red:before,.iv-btn.red:after{background:#ff7d93}' +
        '.iv-btn.off:before,.iv-btn.off:after{display:none}.iv-live b{text-shadow:0 0 22px rgba(120,200,255,.5)}' },

    ember: { vars: {
      bg: 'radial-gradient(ellipse 760px 420px at 50% 42%,rgba(120,48,12,.42),rgba(60,24,8,.16) 55%,transparent 78%) #0b0a09',
      font: '-apple-system,"Helvetica Neue",Helvetica,Arial,sans-serif', light: 200, bold: 400,
      ink: '#f4efe6', dim: '#a89d8f', inc: '#9fc3d4', spd: '#e0a458',
      panel: 'rgba(19,17,16,.84)', line: '#38312b', r: '8px',
      key: 'linear-gradient(180deg,#211d1a,#171412)', keyLine: '#4a4038', keyInk: '#f4efe6',
      on: '#e0a458', onBg: 'linear-gradient(180deg,#3a2714,#24180d)', onInk: '#f0bd78',
      editBg: '#e0a458', edit: '#ffd59a', editInk: '#1b1208',
      redBg: '#e0553e', red: '#f0745f', redInk: '#1a0603',
      slot: '#3a322b', knob: '#f4efe6', chart: 'rgba(19,17,16,.84)', rule: '#4a4038', band: 'rgba(224,164,88,.15)' },
      css: '.iv-btn.red{border-radius:44px}' },

    cluster: { vars: {
      bg: 'linear-gradient(180deg,#0d0f10,#141a1c 45%,#0d0f10)',
      font: '-apple-system,"Helvetica Neue",Helvetica,Arial,sans-serif', light: 300, bold: 400,
      ink: '#eef3f5', dim: '#8b969b', inc: '#6fd0e0', spd: '#e5b567',
      panel: 'linear-gradient(127deg,rgba(255,255,255,.06) 0%,rgba(255,255,255,.025) 38%,rgba(255,255,255,0) 38.4%),linear-gradient(180deg,#1a2023,#12171a)', line: '#333d42', r: '9px',
      key: 'linear-gradient(127deg,rgba(255,255,255,.085) 0%,rgba(255,255,255,.035) 38%,rgba(255,255,255,0) 38.4%),linear-gradient(180deg,#1d2427,#12171a)', keyLine: '#56646a', keyInk: '#eef3f5',
      on: '#6fd0e0', onBg: '#173038', onInk: '#8fe2f0',
      editBg: '#e5b567', edit: '#f5d292', editInk: '#1d1404',
      redBg: '#d92d20', red: '#ee5a4e', redInk: '#ffffff',
      slot: '#2b3438', knob: '#eef3f5', chart: '#101315', rule: '#3a454a', band: 'rgba(111,208,224,.14)' },
      css: '.iv-num,.iv-live b,.iv-stat b{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;letter-spacing:-.04em}' },

    daylight: { vars: {
      bg: 'url(daylight/sheet.webp) #f3ecdd',
      font: '"Helvetica Neue",Helvetica,Arial,sans-serif', light: 700, bold: 700,
      ink: '#22304a', dim: '#5d6678', inc: '#2f6c9c', spd: '#c4502f',
      panel: '#f7f1e4', line: '#d9cfba', r: '12px',
      key: '#fbf6ea', keyLine: '#d9cfba', keyInk: '#22304a',
      on: '#3f7350', onBg: '#3f7350', onInk: '#ffffff',
      editBg: '#f0b64a', edit: '#c98a1c', editInk: '#22304a',
      redBg: '#cf3a33', red: '#b02b26', redInk: '#ffffff',
      slot: '#ddd2bb', knob: '#22304a', chart: '#f7f1e4', rule: '#c9bea6', band: 'rgba(63,115,80,.16)' },
      css: '.iv-sec,.iv-btn,.iv-chart,.iv-coach{box-shadow:inset 0 1px 0 rgba(255,255,255,.9),2px 4px 5px rgba(92,70,36,.28),4px 9px 16px rgba(92,70,36,.16)}' },

    pacer: { vars: {
      bg: 'linear-gradient(rgba(22,18,31,.72),rgba(22,18,31,.94) 46%),url(pacer/stadium.webp) 50% 0/1280px auto no-repeat #16121f',
      font: '"Avenir Next","Trebuchet MS",Verdana,sans-serif', light: 800, bold: 700,
      ink: '#f7f4ff', dim: '#a89bc2', inc: '#7cc8ff', spd: '#ffb347',
      panel: 'linear-gradient(170deg,rgba(52,43,78,.93),rgba(30,24,44,.94))', line: '#54487a', r: '22px',
      key: '#2b2340', keyLine: '#54487a', keyInk: '#f7f4ff',
      on: '#c6f24e', onBg: '#c6f24e', onInk: '#1a2405',
      editBg: '#ffb347', edit: '#ffd59a', editInk: '#2b1a02',
      redBg: '#ff4d3d', red: '#ff8276', redInk: '#ffffff',
      slot: '#41365f', knob: '#f7f4ff', chart: 'rgba(28,23,40,.94)', rule: '#54487a', band: 'rgba(198,242,78,.14)' },
      css: '' },

    vista: { vars: {
      bg: 'linear-gradient(rgba(20,19,48,.25),rgba(28,26,61,.96) 200px),url(vista/sky-night.webp) 0 0/1280px 540px no-repeat #1c1a3d',
      font: 'Roboto,"Helvetica Neue",Arial,sans-serif', light: 800, bold: 700,
      ink: '#fff6e6', dim: '#b9b3d6', inc: '#8cc7ff', spd: '#f6a552',
      panel: 'rgba(20,19,48,.86)', line: '#47437a', r: '20px',
      key: 'linear-gradient(#fbeedd,#e6d2ba)', keyLine: 'transparent', keyInk: '#231f45',
      on: '#5fc46e', onBg: 'linear-gradient(#3d9a4b,#2c7a39)', onInk: '#ffffff',
      editBg: 'linear-gradient(#ffc27d,#f39a45)', edit: '#ffe3bd', editInk: '#231f45',
      redBg: 'linear-gradient(#ec4b52,#cb2b38)', red: 'transparent', redInk: '#ffffff',
      slot: '#47437a', knob: '#fff6e6', chart: 'rgba(20,19,48,.86)', rule: '#5d588f', band: 'rgba(246,165,82,.17)' },
      css: '.iv-btn{border-width:0;box-shadow:0 5px 0 rgba(0,0,0,.35),0 9px 12px rgba(0,0,0,.35),inset 0 2px 0 rgba(255,255,255,.55)}.iv-btn.down{box-shadow:none;transform:translateY(4px)}' },

    clay: { vars: {
      bg: 'url(clay/back.webp) 0 0/1280px 800px no-repeat #efebe0',
      font: '"Space Grotesk",Roboto,"Helvetica Neue",Arial,sans-serif', light: 700, bold: 700,
      ink: '#1d2f3a', dim: '#51636b', inc: '#1f5777', spd: '#c9443f',
      panel: 'rgba(247,243,233,.95)', line: '#d5cdbb', r: '28px',
      key: 'url(clay/slab-cream.webp) 0 0/100% 100% no-repeat', keyLine: 'transparent', keyInk: '#1d2f3a',
      on: '#1f5777', onBg: 'url(clay/slab-ocean.webp) 0 0/100% 100% no-repeat', onInk: '#fff8ec',
      editBg: 'url(clay/slab-blush.webp) 0 0/100% 100% no-repeat', edit: 'transparent', editInk: '#1d2f3a',
      redBg: 'url(clay/slab-coral.webp) 0 0/100% 100% no-repeat', red: 'transparent', redInk: '#fff8ec',
      slot: '#d5cdbb', knob: '#1d2f3a', chart: 'rgba(247,243,233,.95)', rule: '#c9bfa8', band: 'rgba(31,87,119,.15)' },
      css: '.iv-btn{border-width:0}.iv-btn.red{text-shadow:0 1px 3px rgba(110,20,16,.55)}' }
  };

  var CSS =
    '#iv{position:absolute;left:0;top:0;width:1280px;height:800px;overflow:hidden;z-index:45;display:none;' +
    '  background:var(--bg);color:var(--ink);font-family:var(--font);font-weight:var(--bold);letter-spacing:0;line-height:1.2;text-align:left;text-transform:none}' +
    '#iv.show{display:block}' +
    /* Hidden rather than left to draw: two live screens is twice the work for a 2016 tablet. */
    'body.iv-up .screen,body.iv-up .scene,body.iv-up #backdrop,body.iv-up #sweep{visibility:hidden}' +
    '#iv *{box-sizing:border-box}' +
    '.iv-at{position:absolute;white-space:nowrap}' +
    '.iv-end{top:18px;font-size:16px;color:var(--dim)}' +
    '.iv-pill{left:50%;top:10px;transform:translateX(-50%);font-size:15px;font-weight:600;letter-spacing:.14em;padding:6px 20px;border:2px solid currentColor;border-radius:17px;color:var(--ink)}' +
    '.iv-pill.go{color:var(--on)}' +
    '.iv-live{top:60px;width:226px;text-align:center}' +
    '.iv-k{font-size:16px;letter-spacing:.06em;color:var(--dim)}' +
    '.iv-k i{display:inline-block;width:18px;height:5px;border-radius:3px;margin-right:9px;vertical-align:middle}' +
    '.iv-live b{display:inline-block;height:78px;font-size:76px;line-height:78px;font-weight:var(--light)}' +
    '.iv-live small,.iv-stat small,.iv-num small{color:var(--dim);font-weight:var(--bold);letter-spacing:0;font-family:var(--font)}' +
    '.iv-live small{font-size:20px;margin-left:8px}' +
    '.iv-t{font-size:15px;color:var(--dim)}' +
    '.iv-stats{position:absolute;left:256px;top:84px;width:768px;display:flex}' +
    '.iv-stat{flex:1;text-align:center;white-space:nowrap}' +
    '.iv-stat span{display:block;font-size:13px;letter-spacing:.08em;color:var(--dim)}' +
    '.iv-stat b{display:inline-block;margin-top:6px;font-size:32px;line-height:42px;font-weight:var(--light)}' +
    '.iv-stat small{font-size:15px;margin-left:4px}' +
    '.iv-zone{left:896px;top:158px;width:128px;text-align:center;font-size:15px}' +
    '.iv-sec{position:absolute;top:192px;width:510px;height:390px;padding:12px 22px 18px;border:2px solid var(--line);border-radius:var(--r);background:var(--panel)}' +
    '.iv-sec.on{border-color:var(--on)}' +
    '.iv-head{display:flex;justify-content:space-between;align-items:center;height:36px}' +
    '.iv-name{font-size:24px;letter-spacing:.14em}' +
    '.iv-now{font-size:17px;color:var(--ink)}' +
    '.iv-row{height:106px;padding-top:4px}' +
    '.iv-row>div{display:flex;justify-content:space-between;align-items:center}' +
    '.iv-num{font-size:34px;line-height:40px;font-weight:var(--light)}' +
    '.iv-num small{font-size:17px;margin-left:6px}' +
    '.iv-btn{position:relative;display:block;flex:none;min-width:0;max-width:none;margin:0;padding:0;box-shadow:none;text-shadow:none;text-transform:none;text-align:center;font:inherit;letter-spacing:.06em;color:var(--keyInk);background:var(--key);' +
    '  border:2px solid var(--keyLine);border-radius:var(--r);outline:none;touch-action:manipulation;-webkit-tap-highlight-color:rgba(0,0,0,0)}' +
    '.iv-btn.down{transform:scale(.97)}' +
    '.iv-nudge{flex:none;width:62px;height:56px;font-size:32px;line-height:1;border-radius:calc(var(--r) * .6)}' +
    '.iv-nudge:before,.iv-nudge:after{display:none}' +
    '.iv-go{position:absolute;left:22px;bottom:18px;width:462px;height:92px}' +
    '.iv-go b{display:block;font-size:25px;letter-spacing:.1em;font-weight:var(--bold)}' +
    '.iv-go span{display:block;margin-top:5px;font-size:17px;letter-spacing:0}' +
    '.iv-btn.on{background:var(--onBg);border-color:var(--on);color:var(--onInk)}' +
    '.iv-btn.edit{background:var(--editBg);border-color:var(--edit);color:var(--editInk)}' +
    '.iv-btn.red{background:var(--redBg);border-color:var(--red);color:var(--redInk)}' +
    '.iv-btn.off{opacity:.5}' +
    '.iv-mid{position:absolute;left:550px;width:180px;font-size:19px}' +
    '#iv input{-webkit-appearance:none;flex:1;min-width:0;height:56px;margin:0 12px;background:none;outline:none;touch-action:none}' +
    '#iv input::-webkit-slider-runnable-track{height:16px;border-radius:8px;background:var(--fill)}' +
    '#iv input::-webkit-slider-thumb{-webkit-appearance:none;width:46px;height:46px;margin-top:-15px;border-radius:50%;border:none;background:var(--knob);box-shadow:0 2px 6px rgba(0,0,0,.45)}' +
    '.iv-chart{position:absolute;left:24px;top:594px;width:1232px;height:190px;border:1px solid var(--line);border-radius:var(--r);background:var(--chart);overflow:hidden}' +
    '.iv-chart svg{display:block;width:1230px;height:188px}' +
    /* Over the chart, never over a button or a reading. */
    '.iv-coach{position:absolute;left:24px;top:594px;width:1232px;height:190px;padding:26px 44px;display:none;border:2px solid var(--line);border-radius:var(--r);background:var(--chart) ;background-color:var(--solid)}' +
    '.iv-coach.show{display:block}' +
    '.iv-coach span{font-size:14px;letter-spacing:.14em;color:var(--dim)}' +
    '.iv-coach p{margin:10px 0 0;font-size:27px;line-height:1.35}';

  /* ---- state --------------------------------------------------------------
     Slider settings are whole numbers in the unit on screen: speed in tenths,
     incline in halves of a percent. Compared and stepped exactly that way. */
  var KEYS = ['rest', 'work'], NAMES = { rest: 'Rest', work: 'Interval' };
  var root = null, el = {}, theme = null, up = false;
  var raw = null, set = null, points = [], drawnAt = -1;
  var pausedAt = 0, coachTimer = null;

  function kphToTenths(k) { return Math.round(+STRIDE.spd(k, 3) * 10); }
  function tenthsToKph(t) { return STRIDE.mi() ? t / 10 * 1.609344 : t / 10; }
  function bounds() {
    var l = STRIDE.limits(), min = l.minKph > 0 ? l.minKph : 1.6;
    return { spd: [Math.ceil(+STRIDE.spd(min, 3) * 10 - .05), Math.floor(+STRIDE.spd(l.maxKph, 3) * 10 + .05)],
             inc: [Math.ceil(l.minGrade * 2), Math.floor(l.maxGrade * 2)] };
  }
  function clamp(v, b) { return Math.max(b[0], Math.min(b[1], v)); }

  /** What was pressed last time, or a walk and an easy jog. Setting sliders moves nothing. */
  function load() {
    var was = {}, b = bounds(), start = { rest: [5, 0], work: [8, 0] };
    try { was = JSON.parse(global.Stride.intervalSettings()) || {}; } catch (e) {}
    set = {};
    KEYS.forEach(function (k) {
      var v = was[k] && was[k][0] > 0 ? was[k] : start[k];
      set[k] = { spd: clamp(kphToTenths(v[0]), b.spd), inc: clamp(Math.round(v[1] * 2), b.inc) };
    });
  }

  function text(f, v) { return f === 'spd' ? (v / 10).toFixed(1) : (v / 2).toFixed(1); }
  function say(v) { return text('spd', v.spd) + ' ' + STRIDE.spdUnit() + ' at ' + text('inc', v.inc) + '%'; }
  function put(node, t) { if (node.textContent !== t) node.textContent = t; }
  function cls(node, c) { if (node.className !== c) node.className = c; }

  /* ---- the document -------------------------------------------------------- */
  function stat(id, name, unit) {
    return '<div class="iv-stat"><span>' + name + '</span><b data-iv="' + id + '"></b>' +
      (unit === undefined ? '' : '<small data-iv="' + id + 'U">' + unit + '</small>') + '</div>';
  }
  function row(k, f, name) {
    var at = k + '-' + f, label = NAMES[k] + ' ' + name.toLowerCase();
    return '<div class="iv-row"><div><span class="iv-k">' + name + '</span>' +
      '<span class="iv-num"><span data-iv="' + at + '-n"></span><small data-iv="' + at + '-u">%</small></span></div>' +
      '<div><button class="iv-btn iv-nudge" data-iv="' + at + '-down" aria-label="' + label + ' down">−</button>' +
      '<input type="range" step="1" data-iv="' + at + '" aria-label="' + label + '">' +
      '<button class="iv-btn iv-nudge" data-iv="' + at + '-up" aria-label="' + label + ' up">+</button></div></div>';
  }
  function section(k, left) {
    return '<div class="iv-sec" data-iv="' + k + '" style="left:' + left + 'px">' +
      '<div class="iv-head"><span class="iv-name">' + NAMES[k].toUpperCase() + '</span><span class="iv-now" data-iv="' + k + '-now"></span></div>' +
      row(k, 'spd', 'Speed') + row(k, 'inc', 'Incline') +
      '<button class="iv-btn iv-go" data-iv="' + k + '-go"><b data-iv="' + k + '-act"></b><span data-iv="' + k + '-sub"></span></button></div>';
  }
  function live(side, id, name, colour, unit) {
    return '<div class="iv-at iv-live" style="' + side + ':24px"><div class="iv-k"><i style="background:var(--' + colour + ')"></i>' + name + '</div>' +
      '<b data-iv="' + id + '"></b><small data-iv="' + id + 'U">' + unit + '</small><div class="iv-t" data-iv="' + id + 'T"></div></div>';
  }

  function build() {
    var ui = (/([a-z]+)\.html/.exec(global.location.pathname) || [])[1];
    theme = (THEMES[ui] || THEMES.original);
    var v = theme.vars, style = doc.createElement('style'), decl = '';
    for (var k in v) decl += '--' + k + ':' + v[k] + ';';
    /* The coach's ribbon goes over the chart, so it cannot be see-through. */
    decl += '--solid:' + (ui === 'daylight' || ui === 'clay' ? '#f7f3e9' : ui === 'vista' ? '#1c1a3d' : ui === 'pacer' ? '#211b2e' : ui === 'original' ? '#0e1f45' : '#131110') + ';';
    style.textContent = CSS + '#iv{' + decl + '}' + theme.css.replace(/(^|[,}])\.iv-/g, '$1#iv .iv-');
    doc.head.appendChild(style);

    root = doc.createElement('div');
    root.id = 'iv';
    root.innerHTML =
      '<div class="iv-at iv-end" data-iv="clock" style="left:32px"></div><div class="iv-at iv-pill" data-iv="pill"></div>' +
      '<div class="iv-at iv-end" data-iv="who" style="right:32px"></div>' +
      live('left', 'inc', 'Incline', 'inc', '%') + live('right', 'spd', 'Speed', 'spd', '') +
      '<div class="iv-stats">' + stat('elapsed', 'ELAPSED') + stat('dist', 'DISTANCE', '') + stat('count', 'INTERVALS') +
      stat('climb', 'CLIMBED', '') + stat('cals', 'CALORIES', 'kcal') + stat('hr', 'HEART RATE', 'bpm') + '</div><div class="iv-at iv-zone" data-iv="zone"></div>' +
      section('rest', 24) + section('work', 746) +
      '<button class="iv-btn iv-mid" data-iv="lead" style="top:192px;height:136px"></button>' +
      '<button class="iv-btn iv-mid" data-iv="fan" style="top:342px;height:90px"></button>' +
      '<button class="iv-btn iv-mid red" data-iv="red" style="top:446px;height:136px"></button>' +
      '<div class="iv-chart"><svg data-iv="chart" viewBox="0 0 1230 188"></svg></div>' +
      '<div class="iv-coach" data-iv="coach"><span>COACH · TAP TO CLOSE</span><p data-iv="line"></p></div>';
    doc.body.appendChild(root);
    var all = root.querySelectorAll('[data-iv]');
    for (var i = 0; i < all.length; i++) el[all[i].getAttribute('data-iv')] = all[i];

    KEYS.forEach(function (k) {
      STRIDE.tap(el[k + '-go'], function () { press(k); });
      ['spd', 'inc'].forEach(function (f) {
        var at = k + '-' + f;
        el[at].addEventListener('input', function () { move(k, f, +el[at].value); });
        STRIDE.stepper(el[at + '-down'], function (d) { move(k, f, set[k][f] - d); }, 1, f === 'spd' ? 5 : 1);
        STRIDE.stepper(el[at + '-up'], function (d) { move(k, f, set[k][f] + d); }, 1, f === 'spd' ? 5 : 1);
      });
    });
    STRIDE.tap(el.lead, function () { if (raw) STRIDE.pressLead(raw.mode); });
    STRIDE.tap(el.fan, function () { global.Stride.fan(); });
    STRIDE.tap(el.red, red);
    STRIDE.tap(el.coach, function () { quiet(); global.Stride.hushCoach(); });
  }

  /* ---- the controls -------------------------------------------------------- */
  /** A slider or its − and +. Changes this screen and nothing else. */
  function move(k, f, v) {
    set[k][f] = clamp(Math.round(v), bounds()[f]);
    sections();
  }

  /** What a section's button would do now: 'go', 'on', 'edit', 'back' or 'off'. */
  function job(k) {
    var iv = raw.interval;
    if (raw.dmk || (raw.mode !== 'running' && raw.mode !== 'warmup')) return 'off';
    if (iv.section !== k) return 'go';
    if (set[k].spd !== kphToTenths(iv.kph) || set[k].inc !== Math.round(iv.grade * 2)) return 'edit';
    return iv.held ? 'on' : 'back';
  }

  /** The one place on this screen that asks the treadmill to move. */
  function press(k) {
    var j = job(k);
    if (j === 'off' || j === 'on') return;
    global.Stride.interval(k, tenthsToKph(set[k].spd), set[k].inc / 2);
  }

  function red() {
    if (!raw) return;
    if (raw.mode !== 'paused') { STRIDE.pressRed(raw.mode); return; }
    /* STOP becomes END under the same finger. Pressed twice in a hurry it has
       to mean stop, as it does everywhere else, and never "throw me out". */
    if (Date.now() - pausedAt < 1200) { global.Stride.pause(); return; }
    STRIDE.pressEnd();
  }

  /* ---- drawing ------------------------------------------------------------- */
  function sections() {
    var b = bounds(), iv = raw.interval;
    KEYS.forEach(function (k) {
      var j = job(k), v = set[k], here = iv.section === k && j !== 'off';
      cls(el[k], 'iv-sec' + (here ? ' on' : ''));
      put(el[k + '-now'], here ? 'On now ' + STRIDE.mmss(iv.secs) : '');
      ['spd', 'inc'].forEach(function (f) {
        var at = k + '-' + f, s = el[at], frac = (v[f] - b[f][0]) / Math.max(1, b[f][1] - b[f][0]);
        if (+s.min !== b[f][0] || +s.max !== b[f][1]) { s.min = b[f][0]; s.max = b[f][1]; }
        if (+s.value !== v[f]) s.value = v[f];
        var stop = 'calc(23px + (100% - 46px) * ' + frac.toFixed(3) + ')';
        var fill = 'linear-gradient(90deg,' + theme.vars[f] + ' ' + stop + ',' + theme.vars.slot + ' ' + stop + ')';
        if (s.ivFill !== fill) { s.ivFill = fill; s.style.setProperty('--fill', fill); }
        put(el[at + '-n'], text(f, v[f]));
        if (f === 'spd') put(el[at + '-u'], STRIDE.spdUnit());
      });
      var name = NAMES[k].toUpperCase();
      cls(el[k + '-go'], 'iv-btn iv-go' + (j === 'on' ? ' on' : j === 'edit' || j === 'back' ? ' edit' : j === 'off' ? ' off' : ''));
      put(el[k + '-act'], j === 'edit' ? 'UPDATE ' + name : j === 'on' ? name + ' ON' : name);
      put(el[k + '-sub'], j === 'off' ? (raw.mode === 'paused' ? 'Resume first' : 'Workout is ending')
        : (j === 'edit' ? 'Change to ' : j === 'back' ? 'Back to ' : j === 'on' ? '' : 'Go to ') + say(v));
    });
  }

  function remember() {
    var t = raw.elapsed || 0, last = points[points.length - 1];
    if (last && t < last.t) { points = []; last = null; }
    if (last && t - last.t < 1) return;
    points.push({ t: t, v: +STRIDE.spd(raw.speed, 3), g: raw.incline || 0,
                  w: raw.mode === 'running' && raw.interval.section === 'work' });
    /* Two hours a second apart is more than the chart has pixels for. */
    if (points.length > 2400) points = points.filter(function (p, i) { return i % 2 === 0; });
  }

  /* Two strips on one clock. Speed and incline share no scale, and one chart
     with two would invite reading a crossing as if it meant something.
     SVG, because a canvas this size is drawn by the graphics chip, and on an
     Android 9 emulator it never reached the screen. */
  function chart() {
    var n = points.length;
    if (!n || points[n - 1].t === drawnAt) return;
    drawnAt = points[n - 1].t;
    var L = 116, R = 1206, S = [28, 92], G = [116, 160], end = Math.max(60, drawnAt), out = '';
    var top = 0, hi = 0, lo = 0;
    points.forEach(function (p) { top = Math.max(top, p.v); hi = Math.max(hi, p.g); lo = Math.min(lo, p.g); });
    top = Math.max(6, Math.ceil(top / 2) * 2); hi = Math.max(4, Math.ceil(hi / 2) * 2); lo = Math.floor(lo);
    function X(t) { return L + (R - L) * t / end; }
    function ys(p) { return S[1] - (S[1] - S[0]) * p.v / top; }
    function yg(p) { return G[1] - (G[1] - G[0]) * (Math.max(lo, p.g) - lo) / (hi - lo); }
    function box(x, y, w, h, ink, more) {
      out += '<rect x="' + x.toFixed(1) + '" y="' + y + '" width="' + w.toFixed(1) + '" height="' + h + '" style="fill:var(--' + ink + ')' + (more || '') + '"/>';
    }
    function words(t, x, y, align, size, ink) {
      out += '<text x="' + x.toFixed(1) + '" y="' + y + '" text-anchor="' + align + '" style="font-size:' + size + 'px;fill:var(--' + ink + ')">' + t + '</text>';
    }
    for (var i = 0, from = -1; i <= n; i++) {
      if (i < n && points[i].w) { if (from < 0) from = i; }
      else if (from >= 0) {
        var x = X(points[from].t);
        box(x, S[0], Math.max(1, X(points[Math.min(i, n - 1)].t) - x), G[1] - S[0], 'band');
        from = -1;
      }
    }
    box(L, S[1], R - L, 1, 'rule'); box(L, G[1], R - L, 1, 'rule');
    if (lo < 0) box(L, Math.round(yg({ g: 0 })), R - L, 1, 'rule', ';opacity:.5');
    words('Speed', 16, 58, 'start', 15, 'ink'); words(STRIDE.spdUnit(), 16, 76, 'start', 14, 'dim');
    words('Incline', 16, 136, 'start', 15, 'ink'); words('%', 16, 154, 'start', 14, 'dim');
    words(top, L - 10, S[0] + 5, 'end', 13, 'dim'); words('0', L - 10, S[1] + 4, 'end', 13, 'dim');
    words(hi, L - 10, G[0] + 5, 'end', 13, 'dim'); words(lo, L - 10, G[1] + 4, 'end', 13, 'dim');
    var gap = [1, 2, 5, 10, 15, 30].filter(function (m) { return end / 60 / m <= 9; })[0] || 60;
    for (var m = 0; m * 60 <= end; m += gap) words(m + ':00', X(m * 60), 180, 'middle', 13, 'dim');
    box(1128, 8, 14, 11, 'band');
    words('Interval', 1206, 18, 'end', 13, 'dim');
    [[ys, 'spd'], [yg, 'inc']].forEach(function (q) {
      var y = q[0], last = points[n - 1];
      out += '<polyline points="' + points.map(function (p) { return X(p.t).toFixed(1) + ',' + y(p).toFixed(1); }).join(' ') +
        '" style="fill:none;stroke:var(--' + q[1] + ');stroke-width:2.5;stroke-linejoin:round"/>' +
        '<circle cx="' + X(last.t).toFixed(1) + '" cy="' + y(last).toFixed(1) + '" r="5" style="fill:var(--' + q[1] + ')"/>';
    });
    el.chart.innerHTML = out;
  }

  function draw() {
    var mode = raw.mode, left = raw.phaseLeft > 0 ? ' ' + STRIDE.mmss(raw.phaseLeft) : '', now = new Date();
    put(el.clock, now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    put(el.who, raw.who || '');
    put(el.pill, raw.boardOk === false ? 'TREADMILL NOT ANSWERING' : mode === 'warmup' ? 'WARMING UP' + left
      : mode === 'cooldown' ? 'COOLING DOWN' + left : mode === 'paused' ? 'PAUSED'
      : raw.ramping === 'resuming' ? 'RESUMING' : 'WORKING OUT');
    cls(el.pill, 'iv-at iv-pill' + (mode === 'running' && raw.boardOk !== false ? ' go' : ''));

    var iv = raw.interval, going = raw.ramping === 'interval' || raw.ramping === 'resuming';
    put(el.spd, STRIDE.spd(raw.speed)); put(el.spdU, STRIDE.spdUnit());
    put(el.spdT, going && iv.section ? 'target ' + STRIDE.spd(iv.kph) : ' ');
    put(el.inc, (Math.round((raw.incline || 0) * 10) / 10 || 0).toFixed(1));
    put(el.incT, mode === 'running' && iv.section && iv.held && Math.abs(raw.incline - iv.grade) > .25
      ? 'target ' + iv.grade.toFixed(1) + '%' : ' ');
    put(el.elapsed, STRIDE.mmss(raw.elapsed || 0));
    put(el.dist, STRIDE.km(raw.distance || 0)); put(el.distU, STRIDE.distUnit());
    put(el.count, String(iv.count)); put(el.cals, STRIDE.nf(raw.calories || 0));
    put(el.climb, STRIDE.nf(Math.round((raw.climbM || 0) * (STRIDE.mi() ? 3.28084 : 1)))); put(el.climbU, STRIDE.mi() ? 'ft' : 'm');
    put(el.hr, raw.pulse ? String(raw.pulse) : '—');
    STRIDE.zoneTag(el.zone, raw.pulse, raw.hrZones);

    put(el.lead, STRIDE.leadLabel(mode));
    cls(el.lead, 'iv-btn iv-mid' + (mode === 'paused' || mode === 'cooldown' ? ' on' : ''));
    put(el.fan, 'FAN ' + STRIDE.fanName(raw.fan || 0));
    if (mode === 'paused') STRIDE.pausedEnd(el.red, raw.ramping, 'END');
    else put(el.red, STRIDE.redLabel(mode));
    sections();
    remember();
    chart();
  }

  /* ---- joining the interface ------------------------------------------------ */
  function quiet() { clearTimeout(coachTimer); if (root) el.coach.classList.remove('show'); }

  function show(on) {
    if (on === up) return;
    up = on;
    if (on) {
      if (!root) build();
      points = []; drawnAt = -1;
      load();
    } else { quiet(); set = null; }
    root.classList.toggle('show', on);
    doc.body.classList.toggle('iv-up', on);
  }

  var render = global.render, coach = global.coach;

  global.render = function (s) {
    var mode = s && s.mode, on = !!(s && s.interval) && mode !== 'welcome' && mode !== 'summary';
    if (!on) { show(false); raw = null; render(s); return; }
    if (mode === 'paused' && (!raw || raw.mode !== 'paused')) pausedAt = Date.now();
    raw = s;
    /* The interface still gets every frame: it owns the safety-key screen, and
       has to know which state it is in when this one goes away. It is told the
       belt is still, so that scenery nobody can see is not kept moving. */
    var under = {};
    for (var k in s) under[k] = s[k];
    under.speed = 0;
    render(under);
    show(true);
    draw();
  };

  global.coach = function (c) {
    if (!up) { if (coach) coach(c); return; }
    var line = (c && c.line) || '';
    if (!line) return;
    put(el.line, line);
    el.coach.classList.add('show');
    clearTimeout(coachTimer);
    coachTimer = setTimeout(quiet, Math.min(18000, Math.max(9000, 5000 + line.length * 90)));
  };

  /* ---- desktop demo: ?screen=live-intervals ---------------------------------
     A made-up treadmill behind the real screen, twelve minutes in. */
  function demo(q) {
    var s = { speed: 2, incline: 0, distance: 0, elapsed: 0, calories: 0, pulse: 96, fan: 1, dmk: q.dmk === '1', who: 'Sam', climbM: 0, hrZones: [98, 116, 132, 146, 164],
              ramping: '', phaseLeft: 0, phaseTotal: 0, mode: 'running', boardOk: true, segments: 0, plan: 'Intervals',
              interval: { section: '', kph: 0, grade: 0, count: 0, secs: 0, held: false } };
    var iv = s.interval, B = global.Stride, goal = 2;
    function near(v, to, d) { return v < to ? Math.min(to, v + d) : Math.max(to, v - 2 * d); }
    function step(sec) {
      var to = s.mode === 'paused' ? 0 : s.mode === 'cooldown' ? 2 : goal;
      s.speed = near(s.speed, to, sec);
      s.incline = near(s.incline, s.mode === 'cooldown' ? 0 : iv.grade, sec / 3);
      s.ramping = s.mode === 'running' && s.speed !== to ? 'interval' : '';
      if (s.mode === 'paused') return;
      s.elapsed += sec; iv.secs += sec; s.distance += s.speed / 3.6 * sec; s.climbM += s.speed / 3.6 * sec * s.incline / 100; s.calories += s.speed * sec / 55;
      s.pulse = Math.round(s.pulse + (88 + s.speed * 5.5 - s.pulse) * .02 * sec);
    }
    B.interval = function (k, kph, grade) {
      if (k !== iv.section) { iv.secs = 0; if (k === 'work') iv.count++; }
      iv.section = k; iv.kph = goal = kph; iv.grade = grade; iv.held = true; s.mode = 'running';
    };
    B.pause = function () { s.mode = 'paused'; };
    B.resume = B.skipWarmup = function () { s.mode = 'running'; };
    B.coolDown = function () { s.mode = 'cooldown'; s.phaseLeft = 120; };
    B.end = function () { s.mode = 'summary'; };
    B.fan = function () { s.fan = (s.fan + 1) % 5; };
    B.intervalSettings = function () { return '{"rest":[5.6,0],"work":[12.8,2]}'; };
    function frame() {
      var f = JSON.parse(JSON.stringify(s));
      f.elapsed = Math.floor(f.elapsed); f.distance = Math.round(f.distance);
      f.pulse = Math.round(f.pulse); global.render(f);
    }
    frame();
    [['rest', 150, 5.6, 0], ['work', 60, 12, 1], ['rest', 90, 5.6, 0], ['work', 60, 12, 1], ['rest', 95, 5.6, 0],
     ['work', 62, 12.8, 1], ['rest', 88, 5.6, 0], ['work', 75, 12.8, 2], ['rest', 42, 5.6, 0]].forEach(function (p) {
      B.interval(p[0], p[2], p[3]);
      for (var i = 0; i < p[1]; i++) { step(1); raw.interval = iv; raw.speed = s.speed; raw.incline = s.incline; raw.elapsed = s.elapsed; remember(); }
    });
    if (q.mode) s.mode = q.mode;
    frame();
    setInterval(function () { step(.2); frame(); }, 200);
  }

  global.STRIDE_INTERVALS = { demo: demo };
}(window));
