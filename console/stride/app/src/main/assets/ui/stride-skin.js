/* ===========================================================================
   STRIDE — the seven looks, for screens shared by every interface.
   ---------------------------------------------------------------------------
   A screen that every interface needs (your past workouts, for one) is written
   once and takes its colours, type and buttons from the table below, so it
   looks like part of the interface it was opened from. The table is the one
   the interval workout's screen was drawn with, and the values are each
   interface's own.

   Also here: the row of buttons beside BACK on the "how do you want to work
   out" step. They are copies of that interface's BACK button, as the route
   picker's are, and a feature adds its own with [STRIDE_SKIN.button].

   Chromium 51: no `??`, `?.`, object spread, CSS grid or flex `gap`.
   =========================================================================== */
(function (global) {
  'use strict';

  var STRIDE = global.STRIDE, doc = global.document;

  /* vars   CSS custom properties for the sheet below
     css    what custom properties cannot say
     `inc` and `spd` mark incline and speed wherever they appear; `on` is the
     interface's own accent. `heart` and `pace` are a pair to draw on one chart,
     so they never match even where `spd` is a red. */
  var THEMES = {
    original: { vars: {
      bg: 'radial-gradient(ellipse 900px 520px at 50% 44%,rgba(28,58,140,.55) 0%,rgba(10,21,51,.25) 45%,transparent 72%) #050b1f',
      pace: '#ff9d3c', heart: '#ff5c7a',
      font: '"Helvetica Neue",Arial,sans-serif', light: 300, bold: 400,
      ink: '#eaf0ff', dim: '#8fa3d4', inc: '#39e0ff', spd: '#ff9d3c',
      panel: 'linear-gradient(180deg,rgba(30,60,116,.5),rgba(12,26,62,.62))', line: '#34629c', r: '14px',
      key: 'linear-gradient(180deg,rgba(38,74,132,.62),rgba(16,34,78,.72))', keyLine: '#3f78b8', keyInk: '#eaf0ff',
      on: '#5dff9b', onBg: 'linear-gradient(180deg,rgba(28,112,84,.7),rgba(12,60,56,.78))', onInk: '#5dff9b',
      editBg: 'linear-gradient(180deg,rgba(138,78,20,.78),rgba(74,40,14,.85))', edit: '#ffb05c', editInk: '#ffe2c0',
      redBg: 'linear-gradient(180deg,rgba(112,28,52,.72),rgba(64,16,38,.8))', red: '#ff5c7a', redInk: '#ff9aab',
      slot: '#17305f', knob: '#eaf0ff', chart: 'rgba(14,31,69,.75)', rule: '#3d6fa8', band: 'rgba(110,160,255,.18)' },
      css: '.sk-btn{box-shadow:inset 0 0 26px rgba(80,170,255,.1)}.sk-btn:before,.sk-btn:after{content:"";position:absolute;left:34%;right:34%;height:3px;border-radius:2px;background:#5fe3ff;box-shadow:0 0 9px rgba(95,227,255,.9)}' +
        '.sk-btn:before{top:-2px}.sk-btn:after{bottom:-2px}.sk-btn.on:before,.sk-btn.on:after{background:#7dffb0}' +
        '.sk-btn.red:before,.sk-btn.red:after{background:#ff7d93}' +
        '.sk-btn.off:before,.sk-btn.off:after{display:none}' },

    ember: { vars: {
      bg: 'radial-gradient(ellipse 760px 420px at 50% 42%,rgba(120,48,12,.42),rgba(60,24,8,.16) 55%,transparent 78%) #0b0a09',
      pace: '#e0a458', heart: '#f0745f',
      font: '-apple-system,"Helvetica Neue",Helvetica,Arial,sans-serif', light: 200, bold: 400,
      ink: '#f4efe6', dim: '#a89d8f', inc: '#9fc3d4', spd: '#e0a458',
      panel: 'rgba(19,17,16,.84)', line: '#38312b', r: '8px',
      key: 'linear-gradient(180deg,#211d1a,#171412)', keyLine: '#4a4038', keyInk: '#f4efe6',
      on: '#e0a458', onBg: 'linear-gradient(180deg,#3a2714,#24180d)', onInk: '#f0bd78',
      editBg: '#e0a458', edit: '#ffd59a', editInk: '#1b1208',
      redBg: '#e0553e', red: '#f0745f', redInk: '#1a0603',
      slot: '#3a322b', knob: '#f4efe6', chart: 'rgba(19,17,16,.84)', rule: '#4a4038', band: 'rgba(224,164,88,.15)' },
      css: '.sk-btn.red{border-radius:44px}' },

    cluster: { vars: {
      bg: 'linear-gradient(180deg,#0d0f10,#141a1c 45%,#0d0f10)',
      pace: '#e5b567', heart: '#ee5a4e',
      font: '-apple-system,"Helvetica Neue",Helvetica,Arial,sans-serif', light: 300, bold: 400,
      ink: '#eef3f5', dim: '#8b969b', inc: '#6fd0e0', spd: '#e5b567',
      panel: 'linear-gradient(127deg,rgba(255,255,255,.06) 0%,rgba(255,255,255,.025) 38%,rgba(255,255,255,0) 38.4%),linear-gradient(180deg,#1a2023,#12171a)', line: '#333d42', r: '9px',
      key: 'linear-gradient(127deg,rgba(255,255,255,.085) 0%,rgba(255,255,255,.035) 38%,rgba(255,255,255,0) 38.4%),linear-gradient(180deg,#1d2427,#12171a)', keyLine: '#56646a', keyInk: '#eef3f5',
      on: '#6fd0e0', onBg: '#173038', onInk: '#8fe2f0',
      editBg: '#e5b567', edit: '#f5d292', editInk: '#1d1404',
      redBg: '#d92d20', red: '#ee5a4e', redInk: '#ffffff',
      slot: '#2b3438', knob: '#eef3f5', chart: '#101315', rule: '#3a454a', band: 'rgba(111,208,224,.14)' },
      css: '.sk-num{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;letter-spacing:-.04em}' },

    daylight: { vars: {
      bg: 'url(daylight/sheet.webp) #f3ecdd',
      pace: '#2f6c9c', heart: '#b02b26',
      font: '"Helvetica Neue",Helvetica,Arial,sans-serif', light: 700, bold: 700,
      ink: '#22304a', dim: '#5d6678', inc: '#2f6c9c', spd: '#c4502f',
      panel: '#f7f1e4', line: '#d9cfba', r: '12px',
      key: '#fbf6ea', keyLine: '#d9cfba', keyInk: '#22304a',
      on: '#3f7350', onBg: '#3f7350', onInk: '#ffffff',
      editBg: '#f0b64a', edit: '#c98a1c', editInk: '#22304a',
      redBg: '#cf3a33', red: '#b02b26', redInk: '#ffffff',
      slot: '#ddd2bb', knob: '#22304a', chart: '#f7f1e4', rule: '#c9bea6', band: 'rgba(63,115,80,.16)' },
      css: '.sk-card,.sk-btn,.sk-row{box-shadow:inset 0 1px 0 rgba(255,255,255,.9),2px 4px 5px rgba(92,70,36,.28),4px 9px 16px rgba(92,70,36,.16)}' },

    pacer: { vars: {
      bg: 'linear-gradient(rgba(22,18,31,.72),rgba(22,18,31,.94) 46%),url(pacer/stadium.webp) 50% 0/1280px auto no-repeat #16121f',
      pace: '#ffb347', heart: '#ff8276',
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
      pace: '#f6a552', heart: '#ff7f86',
      font: 'Roboto,"Helvetica Neue",Arial,sans-serif', light: 800, bold: 700,
      ink: '#fff6e6', dim: '#b9b3d6', inc: '#8cc7ff', spd: '#f6a552',
      panel: 'rgba(20,19,48,.86)', line: '#47437a', r: '20px',
      key: 'linear-gradient(#fbeedd,#e6d2ba)', keyLine: 'transparent', keyInk: '#231f45',
      on: '#5fc46e', onBg: 'linear-gradient(#3d9a4b,#2c7a39)', onInk: '#ffffff',
      editBg: 'linear-gradient(#ffc27d,#f39a45)', edit: '#ffe3bd', editInk: '#231f45',
      redBg: 'linear-gradient(#ec4b52,#cb2b38)', red: 'transparent', redInk: '#ffffff',
      slot: '#47437a', knob: '#fff6e6', chart: 'rgba(20,19,48,.86)', rule: '#5d588f', band: 'rgba(246,165,82,.17)' },
      css: '.sk-btn{border-width:0;box-shadow:0 5px 0 rgba(0,0,0,.35),0 9px 12px rgba(0,0,0,.35),inset 0 2px 0 rgba(255,255,255,.55)}.sk-btn.down{box-shadow:none;transform:translateY(4px)}' },

    clay: { vars: {
      bg: 'url(clay/back.webp) 0 0/1280px 800px no-repeat #efebe0',
      pace: '#1f5777', heart: '#c9443f',
      font: '"Space Grotesk",Roboto,"Helvetica Neue",Arial,sans-serif', light: 700, bold: 700,
      ink: '#1d2f3a', dim: '#51636b', inc: '#1f5777', spd: '#c9443f',
      panel: 'rgba(247,243,233,.95)', line: '#d5cdbb', r: '28px',
      key: 'url(clay/slab-cream.webp) 0 0/100% 100% no-repeat', keyLine: 'transparent', keyInk: '#1d2f3a',
      on: '#1f5777', onBg: 'url(clay/slab-ocean.webp) 0 0/100% 100% no-repeat', onInk: '#fff8ec',
      editBg: 'url(clay/slab-blush.webp) 0 0/100% 100% no-repeat', edit: 'transparent', editInk: '#1d2f3a',
      redBg: 'url(clay/slab-coral.webp) 0 0/100% 100% no-repeat', red: 'transparent', redInk: '#fff8ec',
      slot: '#d5cdbb', knob: '#1d2f3a', chart: 'rgba(247,243,233,.95)', rule: '#c9bfa8', band: 'rgba(31,87,119,.15)' },
      css: '.sk-btn{border-width:0}.sk-btn.red{text-shadow:0 1px 3px rgba(110,20,16,.55)}' }
  };

  /* Sits under the safety-key and board notices, which are 50 and up in every
     interface and always win. */
  var CSS =
    '.sk{position:absolute;left:0;top:0;width:1280px;height:800px;overflow:hidden;z-index:45;display:none;' +
    '  background:var(--bg);color:var(--ink);font-family:var(--font);font-weight:var(--bold);font-size:18px;letter-spacing:0;line-height:1.2;text-align:left;text-transform:none}' +
    '.sk.show{display:block}' +
    '.sk *{box-sizing:border-box}' +
    '.sk small{font-size:.58em;line-height:1;margin-left:5px;color:var(--dim);font-weight:var(--bold);letter-spacing:0;font-family:var(--font)}' +
    '.sk-at{position:absolute}' +
    '.sk-title{position:absolute;left:32px;top:22px;font-size:36px;line-height:42px;font-weight:var(--light);white-space:nowrap}' +
    '.sk-sub{position:absolute;left:32px;top:68px;font-size:17px;color:var(--dim);white-space:nowrap}' +
    '.sk-k{font-size:14px;letter-spacing:.08em;color:var(--dim);white-space:nowrap}' +
    '.sk-num{font-size:32px;line-height:40px;font-weight:var(--light);white-space:nowrap}' +
    '.sk-card{position:absolute;padding:16px 20px;border:1px solid var(--line);border-radius:var(--r);background:var(--panel)}' +
    '.sk-row{position:absolute;display:block;min-width:0;max-width:none;margin:0;padding:0 20px;box-shadow:none;text-shadow:none;text-transform:none;text-align:left;font:inherit;letter-spacing:0;color:var(--ink);' +
    '  border:1px solid var(--line);border-radius:calc(var(--r) * .7);background:var(--panel);outline:none;touch-action:manipulation;-webkit-tap-highlight-color:rgba(0,0,0,0)}' +
    '.sk-row.down{border-color:var(--on)}' +
    '.sk-btn{position:absolute;display:block;min-width:0;max-width:none;margin:0;padding:0;box-shadow:none;text-shadow:none;text-transform:none;text-align:center;white-space:nowrap;' +
    '  font:inherit;font-size:19px;letter-spacing:.06em;color:var(--keyInk);background:var(--key);border:2px solid var(--keyLine);border-radius:var(--r);outline:none;' +
    '  touch-action:manipulation;-webkit-tap-highlight-color:rgba(0,0,0,0)}' +
    '.sk-btn.down{transform:scale(.97)}' +
    '.sk-btn.on{background:var(--onBg);border-color:var(--on);color:var(--onInk)}' +
    '.sk-btn.red{background:var(--redBg);border-color:var(--red);color:var(--redInk)}' +
    '.sk-btn.off{opacity:.35}' +
    '.sk svg{display:block}.sk svg text{font-family:var(--font)}';

  var ui = (/([a-z]+)\.html/.exec(global.location.pathname) || [])[1];
  var theme = THEMES[ui] || THEMES.original, styled = false;

  function dress() {
    if (styled) return;
    styled = true;
    var decl = '', style = doc.createElement('style');
    for (var k in theme.vars) decl += '--' + k + ':' + theme.vars[k] + ';';
    style.textContent = CSS + '.sk{' + decl + '}' + theme.css.replace(/(^|[,}])\.sk-/g, '$1.sk .sk-');
    doc.head.appendChild(style);
  }

  /** A full screen in this interface's look. Hidden until `show` is added. */
  function sheet(id) {
    dress();
    var root = doc.createElement('div');
    root.id = id;
    root.className = 'sk';
    doc.body.appendChild(root);
    return root;
  }

  function at(x, y, w, h) {
    return 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px';
  }

  /* ---- the buttons beside BACK --------------------------------------------- */
  var extras = [];

  /**
   * @param o.label  what it says
   * @param o.when   function (name) -> whether to offer it to this person
   * @param o.press  function (name)
   */
  function button(o) { extras.push(o); }

  /** Each interface calls this as its setup steps change. */
  function bar(on, who) {
    var back = doc.getElementById('btnBack'), right = 1280 - back.offsetLeft, shown = 0;
    extras.forEach(function (o) {
      var show = on && o.when(who);
      if (!o.el) {
        if (!show) return;
        o.el = back.cloneNode(true);
        o.el.id = '';
        (o.el.querySelector('.lab') || o.el).textContent = o.label;
        back.parentNode.insertBefore(o.el, back.nextSibling);
        STRIDE.tap(o.el, function () { o.press(o.who); });
      }
      o.who = who;
      o.el.classList.toggle('gone', !show);
      o.el.style.cssText = !show ? 'display:none' :
        'display:' + getComputedStyle(back).display + ';position:absolute;bottom:auto;right:auto;margin:0;' +
        'min-width:0;max-width:none;padding-left:0;padding-right:0;text-align:center;white-space:nowrap;letter-spacing:.06em;' +
        'top:' + getComputedStyle(back).top + ';left:' + (right - 240 - shown * 256) + 'px;width:240px;height:' + back.offsetHeight + 'px';
      if (show) { shown++; fit(o.el, 188); }
    });
  }

  /* A long label in a big typeface runs into the button's edges. */
  function fit(el, room) {
    var r = doc.createRange(), box = el.querySelector('.lab') || el;
    r.selectNodeContents(box);
    var w = r.getBoundingClientRect().width;
    if (w > room) box.style.fontSize = Math.floor(parseFloat(getComputedStyle(box).fontSize) * room / w) + 'px';
  }

  /** A button in the top right corner of one of the interface's own screens. */
  function corner(screen, label, press) {
    var back = doc.getElementById('btnBack'), b = back.cloneNode(true);
    b.id = '';
    b.classList.remove('gone');
    var lab = b.querySelector('.lab');
    (lab || b).textContent = label;
    if (lab) lab.style.cssText = 'position:absolute;left:0;right:0;top:0;width:auto;line-height:62px';
    screen.appendChild(b);
    b.style.cssText = 'position:absolute;bottom:auto;right:auto;margin:0;min-width:0;max-width:none;padding:0;text-align:center;' +
      'white-space:nowrap;letter-spacing:.06em;line-height:60px;' + at(1068, ui === 'cluster' ? 84 : 22, 180, 64);
    return STRIDE.tap(b, press);
  }

  /* ---- a line on the workout screen -----------------------------------------
     Where each interface has room for one, in a manual workout and a guided one
     alike: [left, top, width]. Only one thing uses it at a time. */
  var SPOTS = { original: [24, 78, 236], ember: [40, 92, 260], cluster: [890, 16, 240], daylight: [60, 246, 260],
                pacer: [44, 292, 260], vista: [20, 334, 276], clay: [972, 14, 276] };
  var line = null;

  /**
   * @param text  what it says, or '' to take it down
   * @param tone  'good', 'warn' or nothing
   */
  function note(text, tone) {
    if (!line) {
      if (!text) return;
      dress();
      var s = SPOTS[ui] || SPOTS.original;
      line = doc.createElement('div');
      /* Under the coach, PAUSED and every notice. */
      line.style.cssText = 'position:absolute;z-index:4;box-sizing:border-box;height:44px;line-height:42px;text-align:center;white-space:nowrap;' +
        'overflow:hidden;text-overflow:ellipsis;padding:0 14px;pointer-events:none;border-radius:22px;font-size:20px;left:' + s[0] + 'px;top:' + s[1] + 'px;width:' + s[2] + 'px;' +
        'font-family:' + theme.vars.font + ';font-weight:' + theme.vars.bold + ';background:' + (ui === 'clay' ? '#f7f3e9' : theme.vars.panel) + ';border:1px solid ' + theme.vars.line;
      doc.body.appendChild(line);
    }
    line.style.display = text ? 'block' : 'none';
    line.style.color = tone === 'good' ? GOOD[ui] || theme.vars.on : tone === 'warn' ? theme.vars.pace : theme.vars.ink;
    if (line.textContent !== text) line.textContent = text;
  }
  /* Where the accent is the same colour as `pace`, or too dark to read. */
  var GOOD = { ember: '#9fc98a', daylight: '#3f7350', clay: '#2f7a5c' };

  /* Its partner on the other side: one button, for the same kind of use. */
  var KEYS = { original: [1020, 78, 236], ember: [980, 92, 260], cluster: [306, 14, 176], daylight: [964, 246, 260],
               pacer: [976, 292, 260], vista: [984, 334, 276], clay: [972, 236, 276] };
  var live = null;

  /** @param label  what the button says, or '' to take it down */
  function liveKey(label, press) {
    if (!live) {
      if (!label) return;
      dress();
      var s = KEYS[ui] || KEYS.original, h = ui === 'cluster' || ui === 'original' ? 48 : 60;
      live = doc.createElement('div');
      live.className = 'sk';
      live.style.cssText = 'z-index:4;overflow:visible;background:none;' + at(s[0], s[1], s[2], h);
      live.innerHTML = key('', '', 0, 0, s[2], h);
      doc.body.appendChild(live);
      STRIDE.tap(live.firstChild, function () { live.press(); });
    }
    live.press = press;
    live.classList.toggle('show', !!label);
    if (live.firstChild.textContent !== label) live.firstChild.textContent = label;
  }

  /* ---- a screen that closes itself ------------------------------------------
     For one opened from the setup steps. It goes as soon as the console moves
     on, because with the belt moving the live screen is the one to see. */
  function page(id) {
    var root = null, mode = '', openedIn = '';
    var p = {
      show: function (html) {
        if (!root) root = sheet(id);
        root.innerHTML = html;
        if (!p.isOpen()) openedIn = mode;
        root.classList.add('show');
      },
      close: function () { if (root) { root.classList.remove('show'); root.innerHTML = ''; } },
      isOpen: function () { return !!root && root.classList.contains('show'); },
      find: function (sel) { return root.querySelector(sel); },
      /** fn(element) for each tap on something matching [sel]. */
      on: function (sel, fn) {
        Array.prototype.forEach.call(root.querySelectorAll(sel), function (el) {
          STRIDE.tap(el, function () { fn(el); });
        });
      }
    };
    doc.addEventListener('DOMContentLoaded', function () {
      var draw = global.render;
      global.render = function (raw) {
        if (raw) mode = raw.mode;
        if (p.isOpen() && mode !== openedIn) p.close();
        return draw.apply(this, arguments);
      };
    });
    return p;
  }

  /** A button for one of these screens. [attr] is how to find it again. */
  function key(attr, label, x, y, w, h, more) {
    return '<button class="sk-btn' + (more ? ' ' + more : '') + '" ' + attr + ' style="' + at(x, y, w, h) + '">' + label + '</button>';
  }

  global.STRIDE_SKIN = { page: page, key: key, note: note, liveKey: liveKey, sheet: sheet, at: at, button: button, bar: bar, corner: corner, vars: theme.vars };
})(window);
