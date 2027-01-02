/* ===========================================================================
   STRIDE — settings, shared by every interface.
   ---------------------------------------------------------------------------
   One document, injected into whichever UI is up.

   **Why this is not five settings screens.** The five interfaces each own their
   whole DOM and CSS and are meant to look nothing like each other, and the
   Interface picker already lived in all five — five copies of one list, which
   was survivable. Nine sections of real configuration is not: the copy nobody
   opens is the copy that silently stops matching the store.

   **Why it brings its own look rather than inheriting.** The five UIs do not
   share a palette or even variable names — Original is `--bg-0` navy, Ember is
   `--bg` near-black, Daylight is a *light* theme on `--bg:#eae6dc`. There is no
   set of tokens to inherit. So this is self-contained and every selector is
   prefixed `sx-`, which also means it cannot collide with a host document's
   styles. Settings looking the same everywhere is the same call an OS makes.

   Everything is read from and written to the Kotlin bridge immediately — there
   is no Save button and nothing is held here. A console that loses a setting
   because somebody walked away from a form is a console that lies about its own
   configuration.
   =========================================================================== */
(function (global) {
  'use strict';

  var S = null;          // last settings object from the bridge
  var root = null;
  var shadowHost = null;
  var poll = null;

  function bridge() { return global.Stride; }
  function has(fn) { try { return typeof bridge()[fn] === 'function'; } catch (e) { return false; } }

  function load() {
    try { S = JSON.parse(bridge().settingsJson()); } catch (e) { S = S || {}; }
    return S;
  }

  function save(key, value) {
    try { bridge().saveSetting(key, String(value)); } catch (e) {}
    S[key] = value;
  }

  /* ---- styles ------------------------------------------------------------ */
  var CSS = [
    ':host{all:initial}',
    '.sx-root{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;',
    '  background:#050b1f;color:#eaf0ff;',
    '  font-family:"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased;',
    '  user-select:none;-webkit-tap-highlight-color:rgba(0,0,0,0)}',

    '*{margin:0;padding:0;box-sizing:border-box}',
    'button{font-family:inherit;outline:none;border:none;background:none;',
    '  -webkit-tap-highlight-color:rgba(0,0,0,0)}',
    '.sx-root::before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;pointer-events:none;',
    '  background:radial-gradient(ellipse 900px 520px at 50% 44%,',
    '  rgba(28,58,140,.55) 0%,rgba(10,21,51,.25) 45%,transparent 72%)}',

    '.sx-rail{position:relative;z-index:2;flex:none;width:302px;height:100%;',
    '  border-right:1px solid #1e3068;padding:26px 0 0;display:flex;flex-direction:column}',
    '.sx-title{padding:0 30px 22px;font-size:34px;font-weight:200;letter-spacing:.02em}',
    '.sx-navs{flex:1;overflow:hidden}',
    '.sx-nav{display:flex;align-items:center;width:100%;height:66px;padding:0 30px;',
    '  background:none;border:none;color:#7f92c4;font-size:19px;font-weight:300;',
    '  text-align:left;border-left:3px solid transparent}',
    '.sx-nav .sx-ic{width:26px;height:26px;flex:none;opacity:.75;margin-right:16px}',
    '.sx-nav.sx-on{color:#eaf0ff;border-left-color:#39e0ff;background:rgba(57,224,255,.09)}',
    '.sx-nav.sx-on .sx-ic{opacity:1}',
    '.sx-nav.sx-down{background:rgba(57,224,255,.14)}',
    /* The console has a bottom bezel and a finger needs somewhere to land that
       is not the edge of the glass. */
    '.sx-foot{padding:20px 30px 34px}',
    '.sx-close{width:100%;height:78px;border-radius:20px;background:rgba(57,224,255,.14);',
    '  border:2px solid #39e0ff;color:#eaf0ff;font-size:19px;letter-spacing:.16em}',
    '.sx-close.sx-down{transform:scale(.98)}',

    '.sx-panel{position:relative;z-index:2;flex:1;height:100%;padding:34px 40px 0 44px;overflow:hidden}',
    '.sx-pane{display:none;height:100%;flex-direction:column}',
    '.sx-pane.sx-on{display:flex}',
    '.sx-h{font-size:38px;font-weight:200}',
    '.sx-sub{margin-top:9px;color:#7f92c4;font-size:17px;font-weight:300;line-height:1.45;max-width:820px}',
    /* padding-bottom, not a spacer: it scrolls with the content, so the last
       row can always be brought clear of the bezel instead of resting under it. */
    '.sx-scroll{margin-top:24px;flex:1;overflow-y:auto;padding-right:14px;padding-bottom:46px;',
    '  -webkit-overflow-scrolling:touch}',
    '.sx-scroll::-webkit-scrollbar{width:8px}',
    '.sx-scroll::-webkit-scrollbar-thumb{background:#1e3068;border-radius:4px}',

    '.sx-row{display:flex;align-items:center;min-height:84px;padding:16px 0;',
    '  border-bottom:1px solid rgba(30,48,104,.6)}',
    '.sx-row:last-child{border-bottom:none}',
    '.sx-lbl{flex:1;min-width:0;margin-right:20px}',
    '.sx-n{font-size:20px;font-weight:300}',
    '.sx-d{margin-top:5px;font-size:14px;color:#44548a;line-height:1.4}',
    '.sx-ctl{flex:none}',
    '.sx-group{margin-top:30px}',
    '.sx-gh{font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:#44548a;padding-bottom:6px}',

    '.sx-sw{width:96px;height:52px;border-radius:26px;background:rgba(30,48,104,.9);',
    '  border:2px solid #1e3068;position:relative;transition:.16s}',
    '.sx-sw i{position:absolute;top:4px;left:4px;width:40px;height:40px;border-radius:50%;',
    '  background:#44548a;transition:.16s}',
    '.sx-sw.sx-on{background:rgba(57,224,255,.22);border-color:#39e0ff}',
    '.sx-sw.sx-on i{left:48px;background:#39e0ff}',

    '.sx-seg{display:flex;border:2px solid #1e3068;border-radius:16px;overflow:hidden}',
    '.sx-seg button{height:56px;padding:0 22px;background:none;border:none;color:#7f92c4;',
    '  font-size:17px;font-weight:300;border-right:1px solid #1e3068}',
    '.sx-seg button:last-child{border-right:none}',
    '.sx-seg button.sx-on{background:rgba(57,224,255,.16);color:#eaf0ff}',

    '.sx-step{display:flex;align-items:center}',
    '.sx-step button{margin:0 2px}',
    '.sx-step button{width:60px;height:56px;border-radius:14px;background:rgba(22,37,90,.5);',
    '  border:2px solid #1e3068;color:#eaf0ff;font-size:26px;font-weight:200}',
    '.sx-step button.sx-down{background:rgba(57,224,255,.2)}',
    '.sx-step .sx-v{min-width:128px;text-align:center;font-size:24px;font-weight:300}',
    '.sx-step .sx-v small{font-size:15px;color:#7f92c4;margin-left:5px}',

    '.sx-fld{height:56px;min-width:300px;padding:0 18px;border-radius:14px;',
    '  background:rgba(5,11,31,.7);border:2px solid #1e3068;color:#eaf0ff;',
    '  font-size:18px;font-weight:300;font-family:inherit;user-select:text}',
    '.sx-fld.sx-short{min-width:132px}',
    '.sx-fld:focus{border-color:#39e0ff}',

    '.sx-pill{height:56px;padding:0 26px;border-radius:16px;background:rgba(22,37,90,.5);',
    '  border:2px solid #1e3068;color:#eaf0ff;font-size:16px;letter-spacing:.1em}',
    '.sx-pill.sx-down{transform:scale(.98);background:rgba(57,224,255,.2)}',
    '.sx-pill.sx-go{border-color:#39e0ff;background:rgba(57,224,255,.16)}',
    '.sx-pill.sx-warn{border-color:#ff5c7a;color:#ffc4cf}',

    '.sx-state{display:inline-flex;align-items:center;font-size:15px;color:#7f92c4}',
    '.sx-dot{width:10px;height:10px;border-radius:50%;background:#44548a;flex:none;margin-right:9px}',
    '.sx-dot.sx-ok{background:#5dff9b;box-shadow:0 0 12px rgba(93,255,155,.7)}',
    '.sx-dot.sx-bad{background:#ff5c7a;box-shadow:0 0 12px rgba(255,92,122,.6)}',
    '.sx-dot.sx-busy{background:#ff9d3c;animation:sxp 1s infinite}',
    '@keyframes sxp{0%,100%{opacity:1}50%{opacity:.25}}',

    '.sx-people{display:flex;flex-wrap:wrap;margin-top:6px}',
    '.sx-person{width:200px;margin:0 16px 16px 0;padding:18px 14px 14px;border-radius:22px;text-align:center;',
    '  background:rgba(22,37,90,.4);border:2px solid #1e3068;color:#eaf0ff}',
    '.sx-person.sx-on{border-color:#39e0ff;background:rgba(57,224,255,.14)}',
    '.sx-av{width:64px;height:64px;border-radius:50%;margin:0 auto 12px;',
    '  background:rgba(57,224,255,.14);border:2px solid #1e3068;display:flex;',
    '  align-items:center;justify-content:center;font-size:25px;font-weight:200;color:#39e0ff}',
    '.sx-pn{font-size:20px;font-weight:300}',
    '.sx-pd{margin-top:5px;font-size:13px;color:#44548a;min-height:17px;line-height:1.35}',
    '.sx-person.sx-add{border-style:dashed;color:#7f92c4}',
    '.sx-person.sx-add .sx-av{color:#7f92c4;font-size:32px}',

    '.sx-dev{display:flex;align-items:center;padding:18px 20px;margin-top:12px;',
    '  border-radius:18px;background:rgba(22,37,90,.36);border:2px solid #1e3068}',
    '.sx-dev.sx-on{border-color:#39e0ff;background:rgba(57,224,255,.12)}',
    '.sx-dev .sx-dn{flex:1;min-width:0;margin-right:18px}',
    '.sx-dev .sx-pill{margin-left:18px}',
    '.sx-bpm{font-size:30px;font-weight:200;color:#39e0ff;min-width:104px;text-align:right}',
    '.sx-bpm small{font-size:13px;color:#7f92c4;margin-left:4px}',
    '.sx-empty{margin-top:14px;padding:26px;border-radius:18px;text-align:center;',
    '  border:2px dashed #1e3068;color:#44548a;font-size:16px;line-height:1.5}',

    /* --- updates --- */
    '.sx-nav .sx-new{margin-left:auto;width:12px;height:12px;border-radius:50%;background:#39e0ff}',
    '.sx-card{margin-top:4px;padding:26px 28px;border-radius:22px;background:rgba(22,37,90,.45);',
    '  border:2px solid #31488c}',
    '.sx-card.sx-go{border-color:#39e0ff}',
    '.sx-card.sx-bad{border-color:#ff5c7a}',
    '.sx-card-top{display:flex;align-items:center}',
    '.sx-card-top>div{flex:1;min-width:0;margin-right:24px}',
    '.sx-card-t{font-size:27px;font-weight:300}',
    '.sx-card-d{margin-top:6px;font-size:16px;font-weight:300;line-height:1.45;color:#9fb0dc}',
    '.sx-card .sx-pill{flex:none}',
    '.sx-pill.sx-big{height:64px;padding:0 34px;background:#39e0ff;border-color:#39e0ff;color:#050b1f;font-size:18px}',
    '.sx-pill.sx-off{background:none;border:2px dashed #31488c;color:#7f92c4}',
    '.sx-why{margin-top:18px;padding-top:18px;border-top:1px solid #31488c;font-size:18px;',
    '  font-weight:300;line-height:1.45;color:#ffcf96}',
    '.sx-notes{margin-top:20px;padding-top:4px;border-top:1px solid #31488c}',
    '.sx-newrow{display:flex;align-items:center;margin-top:16px}',
    '.sx-newrow>div{flex:1;min-width:0;margin-right:20px}',
    '.sx-newrow-t{font-size:19px;font-weight:300}',
    '.sx-moves{flex:none;padding:5px 10px;border:1px solid #ffb25c;border-radius:8px;',
    '  color:#ffb25c;font-size:13px;letter-spacing:.08em}',

    '.sx-up{position:absolute;top:0;right:0;bottom:0;left:0;z-index:30;display:none;',
    '  background:#050b1f;padding:64px 90px}',
    '.sx-up.sx-on{display:block}',
    '.sx-up-h{font-size:44px;font-weight:200}',
    '.sx-up-d{margin-top:12px;font-size:20px;font-weight:300;line-height:1.45;color:#9fb0dc}',
    '.sx-up-steps{display:flex;margin:32px -10px 0}',
    '.sx-up-step{flex:1;margin:0 10px;padding:24px 26px 26px;border-radius:22px;',
    '  background:rgba(22,37,90,.45);border:2px solid #31488c}',
    '.sx-up-n{font-size:42px;font-weight:200;color:#39e0ff}',
    '.sx-up-t{margin-top:10px;font-size:23px;font-weight:300}',
    '.sx-up-line{display:flex;justify-content:space-between;margin-top:34px;font-size:18px;font-weight:300}',
    '.sx-up-line span:last-child{color:#9fb0dc}',
    '.sx-up-bar{margin-top:12px;height:14px;border-radius:7px;background:#1e3068;overflow:hidden}',
    '.sx-up-bar i{display:block;height:14px;border-radius:7px;background:#39e0ff}',
    '.sx-up-foot{position:absolute;left:90px;right:90px;bottom:56px}',
    '.sx-up-mid{max-width:800px;margin:50px auto 0;text-align:center}',
    '.sx-up-ok{width:92px;height:92px;margin:0 auto 26px;border:2px solid #5dff9b;border-radius:50%}',
    '.sx-up-ok svg{display:block;width:46px;height:46px;margin:21px}',
    '.sx-up-warn{margin:32px 0;padding:24px 30px;border:2px solid #ffb25c;border-radius:22px;',
    '  background:rgba(60,38,10,.35);text-align:left;font-size:18px;font-weight:300;line-height:1.5}',
    '.sx-up-warn b{display:block;margin-bottom:6px;font-size:22px;font-weight:300;color:#ffcf96}',

    '.sx-uis{display:flex;flex-wrap:wrap;margin-top:6px}',
    '.sx-uicard{width:196px;margin:0 14px 14px 0;padding:13px 13px 18px;border-radius:22px;text-align:center;',
    '  background:rgba(22,37,90,.4);border:2px solid #1e3068;color:#eaf0ff}',
    '.sx-uicard.sx-on{border-color:#39e0ff;background:rgba(57,224,255,.14)}',
    '.sx-uicard.sx-soon{opacity:.34}',
    '.sx-uicard svg{display:block;width:168px;height:104px;border-radius:10px;margin:0 auto}',
    '.sx-un{margin-top:12px;font-size:16px;letter-spacing:.16em;text-transform:uppercase}',
    '.sx-ub{margin-top:5px;font-size:12px;color:#44548a;line-height:1.35;min-height:32px}',

    '.sx-kb{position:absolute;left:0;right:0;bottom:0;z-index:20;display:none;',
    '  background:#081127;border-top:2px solid #1e3068;padding:16px 20px 20px}',
    '.sx-kb.sx-on{display:block}',
    '.sx-kb-peek{display:flex;align-items:center;margin:0 6px 14px;height:58px;',
    '  border-radius:14px;background:rgba(5,11,31,.8);border:2px solid #39e0ff;',
    '  padding:0 18px;overflow:hidden}',
    '.sx-kb-peek .sx-kb-lbl{font-size:14px;color:#44548a;flex:none;margin-right:14px;',
    '  text-transform:uppercase;letter-spacing:.14em}',
    '.sx-kb-peek .sx-kb-val{font-size:22px;font-weight:300;color:#eaf0ff;',
    '  white-space:nowrap;overflow:hidden}',
    '.sx-kb-peek .sx-kb-car{color:#39e0ff;font-weight:200}',
    '.sx-kb-row{display:flex;justify-content:center;margin-bottom:8px}',
    '.sx-kb-row button{height:62px;min-width:62px;margin:0 4px;border-radius:12px;',
    '  background:rgba(22,37,90,.75);border:1px solid #1e3068;color:#eaf0ff;',
    '  font-size:22px;font-weight:300}',
    '.sx-kb-row button.sx-down{background:rgba(57,224,255,.28)}',
    '.sx-kb-row button.sx-wide{min-width:150px;font-size:16px;letter-spacing:.1em}',
    '.sx-kb-row button.sx-space{min-width:320px}',
    '.sx-kb-row button.sx-go{border-color:#39e0ff;background:rgba(57,224,255,.18)}',
    '.sx-note{margin-top:20px;padding:18px 20px;border-radius:16px;',
    '  background:rgba(255,157,60,.09);border-left:3px solid #ff9d3c;',
    '  font-size:14px;color:#7f92c4;line-height:1.55}',
    '.sx-ro{font-size:19px;font-weight:300;color:#7f92c4}',
    '.sx-ro b{color:#eaf0ff;font-weight:300}',

    '.sx-zhead{display:flex;align-items:center}',
    '.sx-zhead .sx-pill{margin-right:22px;letter-spacing:normal;font-size:17px}',
    '.sx-zmode{display:flex;align-items:center;justify-content:space-between;height:60px;margin-top:20px}',
    '.sx-zbar{position:relative;height:86px;margin-top:16px}',
    '.sx-zbar .sx-zt{position:absolute;left:0;right:0;top:30px;height:26px;border-radius:13px;',
    '  overflow:hidden;background:#24345f}',
    '.sx-zbar .sx-zt div{position:absolute;top:0;height:26px;line-height:26px;overflow:hidden;',
    '  text-align:center;font-size:15px;font-weight:700;color:#10161a}',
    '.sx-zbar .sx-zn{position:absolute;top:62px;width:60px;margin-left:-30px;text-align:center;',
    '  font-size:15px;line-height:20px;color:#a9b8e0}',
    '.sx-zbar .sx-znow{position:absolute;top:0;width:160px;height:62px;margin-left:-80px;',
    '  text-align:center;font-size:16px;line-height:20px;display:none}',
    '.sx-zbar .sx-znow i{position:absolute;left:78px;top:24px;width:4px;height:38px;border-radius:2px;',
    '  background:#fff;box-shadow:0 0 0 2px #071130}',
    '.sx-zrow{display:flex;align-items:center;height:74px;padding:0 12px;',
    '  border-bottom:1px solid rgba(30,48,104,.6)}',
    '.sx-zrow.sx-on{background:rgba(57,224,255,.09)}',
    '.sx-zchip{width:50px;height:32px;line-height:32px;border-radius:16px;text-align:center;',
    '  font-size:18px;font-weight:700;color:#10161a}',
    '.sx-zname{width:150px;margin-left:20px;font-size:21px;font-weight:300}',
    '.sx-zrange{flex:1;font-size:21px;font-weight:300;color:#c4d0f0}',
    '.sx-zat{margin-right:14px;font-size:16px;color:#a9b8e0}',
    '.sx-znote{margin-top:14px;font-size:16px;line-height:1.45;color:#a9b8e0}',
    '.sx-zmini{display:flex;width:420px;height:12px;margin-top:12px;border-radius:6px;overflow:hidden}'
  ].join('');

  /* ---- tiny DOM helpers -------------------------------------------------- */
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  /* Presses fire on touchstart for the same reason the rest of the console
     does — `click` waits for touch-end plus gesture disambiguation, which reads
     as an ignored press. Mouse events too, so this is usable in a browser. */
  function press(e, fn) {
    if (!e) return e;
    var done = false;
    e.addEventListener('touchstart', function (ev) {
      done = true; e.classList.add('sx-down'); fn(ev); ev.preventDefault();
    }, { passive: false });
    var up = function () { e.classList.remove('sx-down'); };
    e.addEventListener('touchend', up);
    e.addEventListener('touchcancel', up);
    e.addEventListener('click', function (ev) { if (!done) fn(ev); });
    return e;
  }

  function row(name, desc, ctl) {
    // The keyboard covers the row it is editing, so the control needs to carry
    // its own name into the preview.
    if (ctl && ctl.classList && ctl.classList.contains('sx-fld')) ctl.sxLabel = name;
    if (ctl && ctl.querySelector) {
      var inner = ctl.querySelector('.sx-fld');
      if (inner) inner.sxLabel = name;
    }
    var r = el('div', 'sx-row');
    var l = el('div', 'sx-lbl');
    l.appendChild(el('div', 'sx-n', name));
    if (desc) l.appendChild(el('div', 'sx-d', desc));
    r.appendChild(l);
    var c = el('div', 'sx-ctl');
    c.appendChild(ctl);
    r.appendChild(c);
    return r;
  }

  function toggle(key, initial, onChange) {
    var t = el('div', 'sx-sw' + (initial ? ' sx-on' : ''), '<i></i>');
    press(t, function () {
      var on = !t.classList.contains('sx-on');
      t.classList.toggle('sx-on', on);
      if (key) save(key, on);
      if (onChange) onChange(on);
    });
    return t;
  }

  function segment(key, options, current, onChange) {
    var s = el('div', 'sx-seg');
    options.forEach(function (o) {
      var b = el('button', o[0] === current ? 'sx-on' : '', o[1]);
      press(b, function () {
        [].forEach.call(s.children, function (c) { c.classList.remove('sx-on'); });
        b.classList.add('sx-on');
        if (key) save(key, o[0]);
        if (onChange) onChange(o[0]);
      });
      s.appendChild(b);
    });
    return s;
  }

  function stepper(key, value, min, max, inc, unit, dp) {
    var s = el('div', 'sx-step');
    var v = el('div', 'sx-v');
    var draw = function () {
      v.innerHTML = value.toFixed(dp || 0) + '<small>' + unit + '</small>';
    };
    var bump = function (d) {
      value = Math.min(max, Math.max(min, value + d * inc));
      // Floating point: 0.1 + 0.2 has no business reaching a settings store.
      value = Math.round(value * 100) / 100;
      draw();
      save(key, value);
    };
    s.appendChild(press(el('button', '', '&minus;'), function () { bump(-1); }));
    s.appendChild(v);
    s.appendChild(press(el('button', '', '+'), function () { bump(1); }));
    draw();
    return s;
  }

  /* A speed that is stored in km/h whatever the screen says. In miles the
     stepper counts in whole half-mph (1.0, 1.5, 2.0 ...) and converts on the
     way out. The range is the km/h one, narrowed to the half-mph values inside
     it, so a 1–6 km/h range is 1.0–3.5 mph. A value stored off that grid shows
     as it is until the first tap, which lands on the next step in that
     direction. */
  function speedStepper(key, kph, minKph, maxKph) {
    if (!STRIDE.mi()) return stepper(key, kph, minKph, maxKph, 0.5, 'km/h', 1);
    var K = 1.609344, STEP = 0.5, EPS = 1e-9;
    var lo = Math.ceil(minKph / K / STEP - EPS) * STEP;
    var hi = Math.floor(maxKph / K / STEP + EPS) * STEP;
    var mph = kph / K;
    var s = el('div', 'sx-step');
    var v = el('div', 'sx-v');
    var draw = function () { v.innerHTML = mph.toFixed(1) + '<small>mph</small>'; };
    var bump = function (d) {
      var next = d > 0 ? (Math.floor(mph / STEP + EPS) + 1) * STEP
                       : (Math.ceil(mph / STEP - EPS) - 1) * STEP;
      mph = Math.min(hi, Math.max(lo, next));
      draw();
      save(key, Math.round(mph * K * 100) / 100);
    };
    s.appendChild(press(el('button', '', '&minus;'), function () { bump(-1); }));
    s.appendChild(v);
    s.appendChild(press(el('button', '', '+'), function () { bump(1); }));
    draw();
    return s;
  }

  /* Somebody's age, which saves through setPersonAge rather than the global
     store the ordinary stepper writes to — it belongs to a person, not to the
     console.

     "Not set" is a real value and the one it ships in: stepping below the
     bottom clears it rather than sticking at a floor, because declining to
     give a treadmill your age has to stay a supported answer. The first tap
     up lands mid-range rather than at 13, so nobody has to press + forty
     times to reach themselves. */
  function ageStepper(p, onChange) {
    var s = el('div', 'sx-step');
    var v = el('div', 'sx-v');
    var value = p.age || 0;
    var draw = function () {
      v.innerHTML = value >= 13
        ? value + '<small>years</small>' : '<small>not set</small>';
    };
    var bump = function (d) {
      if (value < 13) value = d > 0 ? 40 : 0;
      else value = value + d;
      if (value > 100) value = 100;
      if (value < 13) value = 0;
      draw();
      try { S = JSON.parse(bridge().setPersonAge(p.name, value)); } catch (e) {}
      p.age = value;
      if (onChange) onChange();
    };
    s.appendChild(press(el('button', '', '&minus;'), function () { bump(-1); }));
    s.appendChild(v);
    s.appendChild(press(el('button', '', '+'), function () { bump(1); }));
    draw();
    return s;
  }

  /* The same bargain as age: 0 is "not set", and the first tap up lands on an
     ordinary figure. The range matches Vo2Estimate.RESTING. */
  function restingStepper(p) {
    var s = el('div', 'sx-step'), v = el('div', 'sx-v'), value = p.resting_hr || 0;
    var draw = function () { v.innerHTML = value ? value + '<small>bpm</small>' : '<small>not set</small>'; };
    var bump = function (d) {
      value = value ? value + d : d > 0 ? 60 : 0;
      if (value > 100) value = 100;
      if (value < 30) value = 0;
      draw();
      try { S = JSON.parse(bridge().setPersonRestingHr(p.name, value)); } catch (e) {}
      p.resting_hr = value;
    };
    s.appendChild(press(el('button', '', '&minus;'), function () { bump(-1); }));
    s.appendChild(v);
    s.appendChild(press(el('button', '', '+'), function () { bump(1); }));
    draw();
    return s;
  }

  /* ---- heart-rate zones --------------------------------------------------
     Five zones held as the bpm each one starts at, the same as HrZones.kt,
     which checks whatever is sent and is the only place they are stored. The
     limits here match it so that a button stops rather than being refused. */
  var Z_LOW = 50, Z_HIGH = 217, Z_GAP = 3, Z_MAX_LOW = 120, Z_MAX_HIGH = 220;

  function zonesFromMax(max) {
    return [50, 60, 70, 80, 90].map(function (x) { return Math.ceil(max * x / 100); });
  }

  function ageOk(p) { return p.age >= 13 && p.age <= 100; }
  function maxOk(p) { return p.hr_max >= Z_MAX_LOW && p.hr_max <= Z_MAX_HIGH; }
  function ownOk(p) { return !!p.own_zones && p.own_zones.length === 5; }

  /* Where this person's zones start, or null while they have none. */
  function personZones(p) {
    if (p.zone_mode === 'own') return ownOk(p) ? p.own_zones : null;
    if (p.zone_mode === 'max' && maxOk(p)) return zonesFromMax(p.hr_max);
    return ageOk(p) ? zonesFromMax(220 - p.age) : null;
  }

  function zoneSummary(p) {
    var z = personZones(p);
    if (!z) return 'Not set. Add an age, a maximum heart rate or your own limits.';
    return (p.zone_mode === 'own' ? 'Your own limits.'
          : p.zone_mode === 'max' && maxOk(p) ? 'From a maximum of ' + p.hr_max + ' bpm.'
          : 'Estimated from age.') +
      z.map(function (v, i) { return ' Z' + (i + 1) + ' from ' + v; }).join(',') + ' bpm.';
  }

  /* A press that repeats while held. Going from 98 to 130 is thirty-two taps
     otherwise. [fn] returns false when there is nowhere further to go. */
  function hold(b, fn) {
    var wait = null, run = null;
    var stop = function () { clearTimeout(wait); clearInterval(run); wait = run = null; };
    press(b, function (ev) {
      fn();
      if (!ev || ev.type !== 'touchstart') return;
      stop();
      wait = setTimeout(function () {
        run = setInterval(function () {
          // The page can be closed under a held finger, and then no touchend comes.
          if (!b.offsetParent || fn() === false) stop();
        }, 80);
      }, 400);
    });
    b.addEventListener('touchend', stop);
    b.addEventListener('touchcancel', stop);
    return b;
  }

  /* Draws the editor for [p] into [box]. Every change saves as it is made,
     except that somebody with nothing on file is first shown starting values,
     and those are not theirs until they touch one. */
  function zoneEditor(box, p, onBack) {
    var ZONES = global.STRIDE.ZONES;
    var mode = p.zone_mode || 'age';
    var guess = ageOk(p) ? 220 - p.age : 180;
    var max = maxOk(p) ? p.hr_max : guess;
    var own = ownOk(p) ? p.own_zones.slice() : (personZones(p) || zonesFromMax(guess)).slice();
    // Somebody very old or young can have an estimate outside what may be stored.
    max = Math.min(Z_MAX_HIGH, Math.max(Z_MAX_LOW, max));
    for (var k = 0; k < 5; k++) {
      own[k] = Math.max(k ? own[k - 1] + Z_GAP : Z_LOW, Math.min(Z_HIGH - (4 - k) * Z_GAP, own[k]));
    }
    var pending = false, bpm = 0;

    box.innerHTML = '';
    var top = el('div', 'sx-zhead');
    top.appendChild(press(el('button', 'sx-pill', '&lsaquo; Back to ' + global.STRIDE.esc(p.name)), onBack));
    top.appendChild(el('div', 'sx-h', 'Heart rate zones'));
    box.appendChild(top);

    var modeRow = el('div', 'sx-zmode');
    var base = el('div', 'sx-ctl');
    modeRow.appendChild(segment(null,
      [['age', 'From age'], ['max', 'From max heart rate'], ['own', 'My own limits']], mode, pick));
    modeRow.appendChild(base);
    box.appendChild(modeRow);

    var bar = el('div', 'sx-zbar'), track = el('div', 'sx-zt'), now = el('div', 'sx-znow');
    bar.appendChild(track);
    var fills = [], marks = [], rows = [];
    ZONES.slice(1).forEach(function (z) {
      var f = el('div'); f.style.background = z.colour;
      track.appendChild(f); fills.push(f);
      var m = el('div', 'sx-zn'); bar.appendChild(m); marks.push(m);
    });
    bar.appendChild(now);
    box.appendChild(bar);

    ZONES.slice(1).forEach(function (z, i) {
      var r = el('div', 'sx-zrow');
      var chip = el('div', 'sx-zchip', 'Z' + (i + 1));
      chip.style.background = z.colour;
      r.appendChild(chip);
      r.appendChild(el('div', 'sx-zname', z.name));
      var range = el('div', 'sx-zrange'); r.appendChild(range);
      var ctl = el('div', 'sx-step');
      ctl.appendChild(el('div', 'sx-zat', 'Starts at'));
      ctl.appendChild(hold(el('button', '', '&minus;'), function () { return move(i, -1); }));
      var v = el('div', 'sx-v'); v.style.minWidth = '92px'; ctl.appendChild(v);
      ctl.appendChild(hold(el('button', '', '+'), function () { return move(i, 1); }));
      r.appendChild(ctl);
      box.appendChild(r);
      rows.push({ row: r, range: range, ctl: ctl, v: v });
    });
    var note = el('div', 'sx-znote');
    box.appendChild(note);

    function store() {
      pending = false;
      try { S = JSON.parse(bridge().setPersonZones(p.name, mode, max, own.join(','))); } catch (e) {}
      (S.people || []).forEach(function (q) {
        if (q.name !== p.name) return;
        p.zone_mode = q.zone_mode; p.hr_max = q.hr_max; p.own_zones = q.own_zones;
      });
    }

    function pick(m) {
      mode = m;
      pending = !(m === 'age' || ageOk(p) || (m === 'max' ? maxOk(p) : ownOk(p)));
      if (!pending) store();
      drawBase(); draw();
    }

    function move(i, d) {
      var lo = i ? own[i - 1] + Z_GAP : Z_LOW, hi = i < 4 ? own[i + 1] - Z_GAP : Z_HIGH;
      var next = Math.min(hi, Math.max(lo, own[i] + d));
      if (next === own[i] && !pending) return false;
      own[i] = next;
      store(); draw();
    }

    function drawBase() {
      base.innerHTML = '';
      if (mode === 'age') base.appendChild(ageStepper(p, draw));
      if (mode !== 'max') return;
      var s = el('div', 'sx-step'), v = el('div', 'sx-v');
      var show = function () { v.innerHTML = max + '<small>bpm</small>'; };
      var bump = function (d) {
        var next = Math.min(Z_MAX_HIGH, Math.max(Z_MAX_LOW, max + d));
        if (next === max && !pending) return false;
        max = next; show(); store(); draw();
      };
      s.appendChild(hold(el('button', '', '&minus;'), function () { return bump(-1); }));
      s.appendChild(v);
      s.appendChild(hold(el('button', '', '+'), function () { return bump(1); }));
      base.appendChild(s);
      show();
    }

    function at(v) { return Math.min(100, Math.max(0, (v - Z_LOW) / (Z_MAX_HIGH - Z_LOW) * 100)); }

    function draw() {
      var z = mode === 'own' ? own : mode === 'max' ? zonesFromMax(max)
            : ageOk(p) ? zonesFromMax(220 - p.age) : null;
      for (var i = 0; i < 5; i++) {
        var to = z && (i < 4 ? z[i + 1] : Z_MAX_HIGH);
        fills[i].style.display = marks[i].style.display = z ? '' : 'none';
        rows[i].ctl.style.display = mode === 'own' ? '' : 'none';
        rows[i].range.textContent = !z ? '—'
          : i < 4 ? z[i] + ' to ' + (to - 1) + ' bpm' : z[i] + ' bpm and up';
        rows[i].row.classList.toggle('sx-on',
          !!z && bpm >= z[i] && (i === 4 || bpm < to));
        if (!z) continue;
        fills[i].style.left = at(z[i]) + '%';
        fills[i].style.width = at(to) - at(z[i]) + '%';
        fills[i].textContent = to - z[i] >= 8 ? 'Z' + (i + 1) : '';
        marks[i].style.left = at(z[i]) + '%';
        // Two starts a few beats apart would print over each other.
        marks[i].textContent = i && z[i] - z[i - 1] < 7 ? '' : z[i];
        rows[i].v.textContent = z[i];
      }
      now.style.display = bpm > 0 ? 'block' : 'none';
      now.style.left = at(bpm) + '%';
      now.innerHTML = 'Now ' + bpm + ' bpm<i></i>';
      note.textContent = pending
        ? 'These are only starting values. Nothing is saved until you change one.'
        : mode === 'own'
        ? 'Each zone ends where the next one starts, so there are never gaps. Hold a button to move faster. Changes save as you make them.'
        : mode === 'max'
        ? 'For a maximum heart rate you have measured. Zones start at 50, 60, 70, 80 and 90% of it.'
        : 'Estimated as 220 minus age, which can be 10 to 12 bpm out for any one person. Use your own limits if you know them.';
    }

    drawBase(); draw();

    /* The strap's reading, so somebody can see where they are as they set it. */
    return function () {
      var st = {};
      try { st = JSON.parse(bridge().hrStatus()); } catch (e) {}
      var b = st.connected && st.bpm > 0 ? st.bpm : 0;
      if (b !== bpm) { bpm = b; draw(); }
    };
  }

  /* What a stored password looks like from here. The console does not send
     the password itself — Settings.json() sends `mqtt_pass_set` instead — so
     this is a statement that one exists, never the thing itself. */
  var SECRET_MASK = '••••••••';

  function field(key, value, short, type) {
    var f = el('input', 'sx-fld' + (short ? ' sx-short' : ''));
    f.value = value == null ? '' : value;
    if (type) f.type = type;
    var secret = type === 'password';
    var hadOne = secret && f.value === SECRET_MASK;
    // readonly: the caret and the (never-appearing) system keyboard are both
    // noise here. The on-screen keyboard owns the value.
    f.setAttribute('readonly', 'readonly');
    // Saved when the keyboard closes, not per keystroke — a bridge call per
    // character would write a broker host of "1", "19", "192"… and try to
    // connect to each one.
    f.sxCommit = function () {
      var v = f.value.trim();
      // A password box that was left alone must not wipe the password. This
      // page is never given the stored one, so "empty" here means "nothing
      // was typed", not "clear it" — and putting the mask back keeps the
      // screen honest about the fact that one is still stored.
      if (secret && (v === '' || v === SECRET_MASK)) {
        if (hadOne) f.value = SECRET_MASK;
        return;
      }
      save(key, v);
    };
    press(f, function () {
      // Clear the mask before the keyboard opens, or the first thing typed
      // lands on the end of eight bullets and gets saved that way.
      if (secret && f.value === SECRET_MASK) f.value = '';
      openKeyboard(f);
    });
    return f;
  }

  function group(title) {
    var g = el('div', 'sx-group');
    if (title) g.appendChild(el('div', 'sx-gh', title));
    return g;
  }


  /* ---- on-screen keyboard ------------------------------------------------
     The console never shows the system one.

     It has an IME installed and enabled (AOSP LatinIME) but the activity runs
     under SYSTEM_UI_FLAG_FULLSCREEN | HIDE_NAVIGATION | IMMERSIVE_STICKY, and
     `dumpsys input_method` confirms `mInputShown=false` when a WebView field
     takes focus: the window never gives it room. Dropping immersive mode to
     get a keyboard would put the Android navigation bar across the bottom of a
     treadmill console for the sake of typing a name twice in its life.

     So the screen brings its own. It is also simply better here — sized for
     the panel, laid out for what actually gets typed (names, hostnames,
     passwords) and reachable at arm's length.
     -------------------------------------------------------------------- */
  var kb = null, kbTarget = null, kbShift = false;

  var KB_ROWS = [
    '1234567890'.split(''),
    'qwertyuiop'.split(''),
    'asdfghjkl'.split(''),
    'zxcvbnm'.split('')
  ];
  /* Everything a broker host, a topic prefix or a password realistically needs,
     and nothing else — a full symbol plane would be another shift layer to
     find. */
  var KB_SYMS = ['.', '-', '_', ':', '/', '@', '#', '!'];

  function buildKeyboard() {
    if (kb) return kb;
    kb = el('div', 'sx-kb');
    var peek = el('div', 'sx-kb-peek');
    kb.appendChild(peek);

    var draw = function () {
      var v = kbTarget ? kbTarget.value : '';
      var label = (kbTarget && kbTarget.sxLabel) || '';
      // Password fields are dotted here too — the keyboard is at chest height
      // on a screen in a room, not on a phone held to your face.
      if (kbTarget && kbTarget.type === 'password') v = v.replace(/./g, '\u2022');
      peek.innerHTML =
        (label ? '<span class="sx-kb-lbl">' + label + '</span>' : '') +
        '<span class="sx-kb-val">' + v.replace(/</g, '&lt;') +
        '<span class="sx-kb-car">|</span></span>';
    };
    kb.sxDraw = draw;

    var type = function (ch) {
      if (!kbTarget) return;
      if (kbTarget.sxKeys && kbTarget.sxKeys.indexOf(ch.toUpperCase()) < 0) return;
      var max = parseInt(kbTarget.getAttribute('maxlength') || '0', 10);
      if (max && kbTarget.value.length >= max) return;
      kbTarget.value += ch;
      if (kbTarget.sxTidy) kbTarget.value = kbTarget.sxTidy(kbTarget.value);
      // Shift is a one-shot, as on every phone keyboard. Left latched it types
      // KEZ when you wanted Kez, and nothing on screen explains why.
      if (kbShift) { kbShift = false; paintCase(); }
      draw();
      if (kbTarget.sxFull && kbTarget.value.length >= max) closeKeyboard();
    };

    /* Names want a capital; hostnames and topic prefixes do not. Auto-shift
       only where a capital is the likely next character. */
    var autoShift = function () {
      kbShift = !!(kbTarget && kbTarget.sxCapitalise && !kbTarget.value.length);
      paintCase();
    };

    KB_ROWS.forEach(function (chars, i) {
      var r = el('div', 'sx-kb-row');
      chars.forEach(function (c) {
        var b = press(el('button', '', c), function () {
          type(kbShift && i > 0 ? c.toUpperCase() : c);
        });
        b.sxChar = c;
        r.appendChild(b);
      });
      if (i === 3) {
        r.insertBefore(press(el('button', 'sx-wide', 'SHIFT'), function () {
          kbShift = !kbShift;
          paintCase();
        }), r.firstChild);
        r.appendChild(press(el('button', 'sx-wide', 'DELETE'), function () {
          if (!kbTarget) return;
          kbTarget.value = kbTarget.value.slice(0, -1);
          if (kbTarget.sxTidy) kbTarget.value = kbTarget.sxTidy(kbTarget.value);
          draw();
        }));
      }
      kb.appendChild(r);
    });

    kb.sxAutoShift = autoShift;

    var last = el('div', 'sx-kb-row');
    KB_SYMS.forEach(function (c) {
      last.appendChild(press(el('button', '', c), function () { type(c); }));
    });
    last.appendChild(press(el('button', 'sx-space', 'space'), function () { type(' '); }));
    last.appendChild(press(el('button', 'sx-wide sx-go', 'DONE'), closeKeyboard));
    kb.appendChild(last);

    root.appendChild(kb);
    return kb;
  }

  function paintCase() {
    if (!kb) return;
    var only = kbTarget && kbTarget.sxKeys;
    [].forEach.call(kb.querySelectorAll('.sx-kb-row button'), function (b) {
      // Dim the keys this box can't use, so a wrong one is never a mystery.
      var ch = b.sxChar || (/^.$/.test(b.textContent) ? b.textContent : '');
      b.style.opacity = only && ch && only.indexOf(ch.toUpperCase()) < 0 ? '.18' : '';
      if (b.sxChar && /[a-z]/i.test(b.sxChar)) {
        b.textContent = kbShift || only ? b.sxChar.toUpperCase() : b.sxChar;
      }
    });
  }

  function openKeyboard(input) {
    buildKeyboard();
    kbTarget = input;
    kb.sxAutoShift();
    kb.sxDraw();
    kb.classList.add('sx-on');
  }

  function closeKeyboard() {
    if (!kb) return;
    kb.classList.remove('sx-on');
    // Commit on close, the same moment a blur would have.
    var t = kbTarget;
    kbTarget = null;
    if (t && t.sxCommit) t.sxCommit();
  }

  /* ---- sections ---------------------------------------------------------- */
  var ICONS = {
    people: 'M12 12a5 5 0 100-10 5 5 0 000 10zm-9 9a9 9 0 0118 0',
    hr: 'M12 21s-8-5.4-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.6-8 11-8 11z',
    ha: 'M3 11l9-8 9 8M5 10v10h14V10',
    deck: 'M3 17h18M6 17l3-9h6l3 9M9 8V5h6v3',
    coach: 'M4 5h16v11H9l-5 4V5z',
    ui: 'M3 4h18v14H3zM3 9h18M9 9v9',
    screen: 'M3 4h18v12H3zM8 20h8M12 16v4',
    routes: 'M3 18l6-3 6 3 6-3V6l-6 3-6-3-6 3zM9 15V6M15 18V9',
    about: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 10v7M12 7h.01'
  };

  var SECTIONS = [
    ['people', 'Who works out',  paneWho],
    ['hr',     'Heart rate',     paneHeart],
    ['ha',     'Home Assistant', paneHa],
    ['deck',   'Treadmill',      paneDeck],
    ['routes', 'My routes',      paneRoutes],
    ['coach',  'Coach',          paneCoach],
    ['ui',     'Interface',      paneUi],
    ['screen', 'Display',        paneScreen],
    ['about',  'About',          paneAbout]
  ];

  function head(pane, title, sub) {
    pane.appendChild(el('div', 'sx-h', title));
    pane.appendChild(el('div', 'sx-sub', sub));
    var sc = el('div', 'sx-scroll');
    pane.appendChild(sc);
    return sc;
  }

  // --- who walks ---
  function paneWho(pane) {
    var sc = head(pane, 'Who works out',
      'Everyone who uses this treadmill. Each person keeps their own distance and ' +
      'history, and chooses whether any of it leaves the console.');

    var g = group('Household');
    var list = el('div', 'sx-people');
    g.appendChild(list);
    sc.appendChild(g);

    function drawPeople() {
      list.innerHTML = '';
      (S.people || []).forEach(function (p) {
        var c = el('button', 'sx-person' + (p.name === S.default_walker ? ' sx-on' : ''));
        var bits = [];
        bits.push(p.coached ? 'Coaching' : 'No coaching');
        // Being linked is a different fact from being published, and the one
        // people actually ask about: is this the same person Home Assistant
        // knows? Somebody with no link is not broken — they simply only exist
        // here, and saying so is better than leaving it to be guessed.
        bits.push(p.ha_person ? 'linked' : 'console only');
        if (stravaOf(p).linked) bits.push('Strava');
        c.innerHTML = '<div class="sx-av">' + global.STRIDE.esc(p.name.charAt(0).toUpperCase()) + '</div>' +
                      '<div class="sx-pn">' + global.STRIDE.esc(p.name) + '</div>' +
                      '<div class="sx-pd">' + bits.join(' · ') + '</div>';
        press(c, function () { editPerson(p); });
        list.appendChild(c);
      });
      var add = el('button', 'sx-person sx-add',
        '<div class="sx-av">+</div><div class="sx-pn">Add someone</div><div class="sx-pd"></div>');
      press(add, addPerson);
      list.appendChild(add);
    }

    /**
     * An inline field, not `prompt()`.
     *
     * `window.prompt` in an Android WebView does nothing at all unless the app
     * installs a WebChromeClient to handle `onJsPrompt` — it returns null and
     * the button appears dead. This console has no WebChromeClient, and adding
     * one to get a system dialog on a treadmill is the wrong trade anyway: the
     * dialog is sized for a phone and lands wherever it likes.
     */
    function addPerson() {
      detail.innerHTML = '';
      detail.appendChild(el('div', 'sx-gh', 'Add someone'));

      var input = el('input', 'sx-fld');
      input.setAttribute('placeholder', 'Name');
      input.setAttribute('maxlength', '20');
      input.setAttribute('autocomplete', 'off');

      var commit = function () {
        var name = input.value.trim();
        if (!name) return;
        try { S = JSON.parse(bridge().addPerson(name)); } catch (e) {}
        detail.innerHTML = '';
        drawPeople(); drawDefault(); drawHa();
      };
      input.setAttribute('readonly', 'readonly');
      input.sxCapitalise = true;
      input.sxCommit = function () {};
      press(input, function () { openKeyboard(input); });

      var wrap = el('div');
      wrap.style.cssText = 'display:flex;align-items:center';
      input.style.marginRight = '14px';
      wrap.appendChild(input);
      wrap.appendChild(press(el('button', 'sx-pill sx-go', 'ADD'), commit));

      detail.appendChild(row('Their name',
        'Everyone who works out gets their own totals. Coaching and recording are ' +
        'set per person once they are here.', wrap));

      // Straight into the keyboard — the only reason to be on this screen is
      // to type a name.
      openKeyboard(input);
    }

    /* --- Strava, one account per person ---

       The console never sees a Strava password. It shows a code, a phone signs
       in, and this page asks the console every tick whether that has happened. */
    function stravaOf(p) {
      if (!has('stravaStatus')) return {};
      try { return JSON.parse(bridge().stravaStatus(p.id)) || {}; } catch (e) { return {}; }
    }

    function drawQr(rows) {
      var quiet = 4, n = rows.length + quiet * 2, px = Math.max(4, Math.floor(260 / n));
      var c = document.createElement('canvas');
      c.width = c.height = n * px;
      var g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#000';
      rows.forEach(function (r, y) {
        for (var x = 0; x < r.length; x++) {
          if (r.charAt(x) === '1') g.fillRect((x + quiet) * px, (y + quiet) * px, px, px);
        }
      });
      c.style.cssText = 'flex:none;border-radius:12px;margin-right:28px';
      return c;
    }

    function stravaBox(p) {
      var esc = global.STRIDE.esc;
      var box = el('div');
      // Its row is the last child of this box, so the list's own line is missing.
      box.style.borderBottom = '1px solid rgba(30,48,104,.6)';
      var showing = '';     // what is drawn, so a tick only redraws a change
      var linking = null;   // what stravaOpen gave, while the code is up

      function start() {
        var o = {};
        try { o = JSON.parse(bridge().stravaOpen(p.id)); } catch (e) {}
        if (!o.url) { draw(o.error || 'The link page could not open.'); return; }
        linking = o;
        steps();
      }

      /* What to do, beside the code. The first person also has to make the
         Strava app, and the list moves on by itself once that is saved. */
      function steps() {
        var o = linking, name = esc(p.name);
        var first = !(linking.app = !!stravaOf(p).app);
        var list = first ? [
          'Scan the code with your phone. It must be on the same wifi as the treadmill.',
          'The phone shows what to enter on Strava\'s website. Strava calls this making an app, but there is nothing to install.',
          'Strava gives you a Client ID and a Client Secret. Copy both into the phone page and press <b>Save</b>.',
          'Press <b>Connect with Strava</b> and approve. Leave the box about uploading ticked.'
        ] : [
          'Scan the code with ' + name + '\'s phone, or carry on there if it is already open. It must be on the same wifi as the treadmill.',
          'Press <b>Connect with Strava</b> and sign in as ' + name + '.',
          'Leave the box about uploading ticked, and approve.'
        ];
        box.innerHTML = '';
        var r = el('div', 'sx-row');
        r.appendChild(drawQr(o.qr));
        var t = el('div', 'sx-lbl');
        t.appendChild(el('div', 'sx-n', first ? 'Set up Strava, once for this treadmill' : 'Link ' + name + ' to Strava'));
        t.appendChild(el('div', 'sx-d', first
          ? 'About 5 minutes. Whoever does this needs a Strava subscription.'
          : 'This screen changes to Linked by itself.'));
        list.forEach(function (text, i) {
          var line = el('div', '', (i + 1) + '. ' + text);
          line.style.cssText = 'margin-top:10px;font-size:18px;line-height:1.35;color:#eaf0ff';
          t.appendChild(line);
        });
        var at = el('div', 'sx-ro', 'No camera? Open ' + esc(o.url));
        at.style.marginTop = '14px';
        t.appendChild(at);
        t.appendChild(el('div', 'sx-d', 'The page stays open for ' + o.minutes + ' minutes.'));
        r.appendChild(t);
        r.appendChild(press(el('button', 'sx-pill', 'CANCEL'), function () {
          linking = null;
          try { bridge().stravaClose(); } catch (e) {}
          draw();
        }));
        box.appendChild(r);
      }

      function draw(problem) {
        var s = stravaOf(p);
        var bits;
        showing = JSON.stringify(s);
        box.innerHTML = '';
        if (s.linked && !s.relink) {
          bits = ['Linked' + (s.athlete ? ' as ' + esc(s.athlete) : '') + '. Workouts go to Strava when they finish.'];
          if (s.waiting) bits.push(s.waiting + (s.waiting === 1 ? ' workout is' : ' workouts are') + ' waiting to send.');
          else if (s.last) bits.push(esc(s.last));
        } else if (s.relink) {
          bits = ['Strava needs ' + esc(p.name) + ' to link again. ' +
            (s.waiting ? 'Workouts waiting will send after that.' : '')];
        } else {
          bits = ['Send ' + esc(p.name) + '\'s workouts to their own Strava account.'];
          if (!s.app) bits.push('The first time takes about 5 minutes and needs a Strava subscription. The steps are on the next screen.');
        }
        if (problem) bits = [esc(problem)];
        var ctl = el('div');
        if (!s.linked || s.relink) {
          ctl.appendChild(press(el('button', 'sx-pill sx-go', s.relink ? 'LINK AGAIN' : 'LINK STRAVA'), start));
        }
        if (s.linked) {
          var off = press(el('button', 'sx-pill sx-warn', 'UNLINK'), function () {
            try { bridge().stravaUnlink(p.id); } catch (e) {}
            draw(); drawPeople();
          });
          if (s.relink) off.style.marginLeft = '14px';
          ctl.appendChild(off);
        }
        box.appendChild(row('Strava', bits.join(' '), ctl));
      }

      pane.sxTick = function () {
        if (!box.parentNode || !detail.contains(box)) { pane.sxTick = null; return; }
        var s = stravaOf(p);
        if (linking) {
          if (s.open) { if (!!s.app !== linking.app) steps(); return; }
          linking = null;                    // linked, or the page timed out
          draw(s.linked && !s.relink ? '' : 'The link page closed before Strava was linked. Try again.');
          drawPeople();
        } else if (JSON.stringify(s) !== showing) draw();
      };
      draw();
      return box;
    }

    /* The zone editor takes the whole pane: five rows and a scale do not fit
       under a list of people, and nothing else here matters while it is up. */
    var page = el('div');
    page.style.display = 'none';
    pane.appendChild(page);

    function editZones(p) {
      var others = [].filter.call(pane.children, function (c) { return c !== page; });
      var top = sc.scrollTop;
      others.forEach(function (c) { c.style.display = 'none'; });
      page.style.display = '';
      pane.sxTick = zoneEditor(page, p, function () {
        pane.sxTick = null;
        page.innerHTML = '';
        page.style.display = 'none';
        others.forEach(function (c) { c.style.display = ''; });
        editPerson(p);
        sc.scrollTop = top;
      });
      pane.sxTick();
    }

    /* Editing is a second tap on the card rather than a nested screen: there
       are only three things to change and one of them is "remove". */
    function editPerson(p) {
      function drawZones() {
        var z = personZones(p);
        var r = row('Heart rate zones', zoneSummary(p),
          press(el('button', 'sx-pill sx-go', 'EDIT ZONES'), function () { editZones(p); }));
        if (z) {
          var mini = el('div', 'sx-zmini');
          z.forEach(function (v, i) {
            var f = el('i');
            f.style.flex = (i < 4 ? z[i + 1] - v : Math.max(Z_GAP, Math.min(18, Z_MAX_HIGH - v))) + ' 1 0%';
            f.style.background = global.STRIDE.ZONES[i + 1].colour;
            mini.appendChild(f);
          });
          r.firstChild.appendChild(mini);
        }
        detail.replaceChild(r, zoneRow);
        zoneRow = r;
      }

      detail.innerHTML = '';
      detail.appendChild(el('div', 'sx-gh', global.STRIDE.esc(p.name)));
      detail.appendChild(row('Home Assistant',
        p.ha_person
          ? 'Linked, so workouts recorded here line up with the person Home '
            + 'Assistant already knows.'
          : 'Not linked. This person exists only on the console — recording '
            + 'them still works, it just creates a device with no matching '
            + 'person in Home Assistant.',
        el('div', 'sx-ro', p.ha_person
          ? '<b>' + p.ha_person + '</b>' : 'console only')));
      detail.appendChild(row('Coaching',
        'Send this workout to Home Assistant to be turned into words. The prompt there ' +
        'carries one person\'s weight and blood pressure, which is why this is per person.',
        toggle(null, p.coached, function (on) {
          try { S = JSON.parse(bridge().setPersonFlag(p.name, 'coached', on)); } catch (e) {}
          p.coached = on; drawPeople();
        })));
      detail.appendChild(row('Age',
        'Only used to estimate heart rate zones. Leave it unset if you would rather ' +
        'not say, or set your own zones below.',
        ageStepper(p, drawZones)));
      var zoneRow = el('div');
      detail.appendChild(zoneRow);
      drawZones();
      detail.appendChild(row('Resting heart rate',
        'Your pulse sitting quietly, first thing in the morning if you can. With your ' +
        'age, it lets STRIDE estimate your VO2 max from a workout. Used for nothing else.',
        restingStepper(p)));
      detail.appendChild(row('Record to Home Assistant',
        'Their distance, time and calories, published under their own name.',
        toggle(null, p.publish, function (on) {
          try { S = JSON.parse(bridge().setPersonFlag(p.name, 'publish', on)); } catch (e) {}
          p.publish = on; drawPeople();
        })));
      if (has('stravaStatus')) detail.appendChild(stravaBox(p));
      detail.appendChild(row('Start as ' + global.STRIDE.esc(p.name),
        'Assume this person when the belt starts without anyone tapping a name.',
        press(el('button', 'sx-pill', 'MAKE DEFAULT'), function () {
          save('default_walker', p.name); drawPeople(); drawDefault();
        })));
      detail.appendChild(row('Remove ' + global.STRIDE.esc(p.name),
        'Their recorded workouts are not deleted.',
        press(el('button', 'sx-pill sx-warn', 'REMOVE'), function () {
          try { S = JSON.parse(bridge().removePerson(p.name)); } catch (e) {}
          detail.innerHTML = ''; drawPeople(); drawDefault(); drawHa();
        })));
    }

    var detail = group('');
    sc.appendChild(detail);

    /* Offered, never applied. A list arriving over MQTT is not permission to
       create walkers on somebody's treadmill — the person standing in front of
       it decides, one at a time. */
    var fromHa = group('From Home Assistant');
    var haBox = el('div', 'sx-people');
    fromHa.appendChild(haBox);
    sc.appendChild(fromHa);

    function drawHa() {
      var list = [];
      try { list = JSON.parse(bridge().haPeople()); } catch (e) {}
      haBox.innerHTML = '';
      fromHa.style.display = list.length ? '' : 'none';
      list.forEach(function (h) {
        var c = el('button', 'sx-person');
        c.innerHTML = '<div class="sx-av">' + global.STRIDE.esc(h.first.charAt(0).toUpperCase()) + '</div>' +
                      '<div class="sx-pn">' + global.STRIDE.esc(h.first) + '</div>' +
                      '<div class="sx-pd">' + global.STRIDE.esc(h.name) + '</div>';
        press(c, function () {
          try { S = JSON.parse(bridge().addHaPerson(h.entity_id, h.first)); } catch (e) {}
          drawPeople(); drawDefault(); drawHa();
        });
        haBox.appendChild(c);
      });
    }

    var g2 = group('When nobody chooses');
    var defRow = el('div');
    g2.appendChild(defRow);
    g2.appendChild(row('Guest workouts',
      'A one-off workout counted on the console but never recorded against a person. ' +
      'Guests are never coached and never published.',
      toggle('allow_guest', S.allow_guest !== false)));
    sc.appendChild(g2);

    var g3 = group('iPhone');
    g3.appendChild(row('Phone link',
      'For Stride Companion, an iPhone app that is on its way. Lets a phone on ' +
      'your wifi ask to pair with this treadmill.',
      toggle('phone_link', !!S.phone_link)));
    sc.appendChild(g3);

    function drawDefault() {
      defRow.innerHTML = '';
      var opts = [['', 'Ask every time']];
      (S.people || []).forEach(function (p) { opts.push([p.name, global.STRIDE.esc(p.name)]); });
      defRow.appendChild(row('Start as', 'Who the welcome screen assumes.',
        segment('default_walker', opts, S.default_walker || '', function () { drawPeople(); })));
    }

    drawPeople();
    drawDefault();
    drawHa();
  }

  // --- heart rate ---
  function paneHeart(pane) {
    var sc = head(pane, 'Heart rate',
      'A Bluetooth chest strap is how most machines get a pulse here. Some ' +
      'treadmills also wire contact grips on the handlebar to the board, but many do not, including the one STRIDE was built on.');

    var g = group('Where the pulse comes from');
    g.appendChild(row('Source',
      'Automatic prefers a paired strap and falls back to the board. If your machine has no grips, the board reads zero and only a strap will work.',
      segment('hr_source', [['auto', 'Automatic'], ['strap', 'Strap only'], ['grips', 'Board only']],
        S.hr_source || 'auto')));
    sc.appendChild(g);

    var g2 = group('Paired strap');
    var pairedBox = el('div');
    g2.appendChild(pairedBox);
    sc.appendChild(g2);

    var g3 = group('Add a strap');
    var scanBtn = press(el('button', 'sx-pill sx-go', 'SCAN'), function () {
      scanBtn.textContent = 'SCANNING';
      foundBox.innerHTML = '<div class="sx-empty"><span class="sx-state">' +
        '<i class="sx-dot sx-busy"></i>Looking for straps…</span></div>';
      try { bridge().hrScan(); } catch (e) {}
      setTimeout(drawFound, 9000);
    });
    g3.appendChild(row('Scan for straps',
      'Any strap using the standard Bluetooth heart rate service — Polar, Garmin, ' +
      'Wahoo, Coospo and most others.', scanBtn));
    var foundBox = el('div');
    g3.appendChild(foundBox);
    sc.appendChild(g3);

    function drawFound() {
      scanBtn.textContent = 'SCAN AGAIN';
      var list = [];
      try { list = JSON.parse(bridge().hrFound()); } catch (e) {}
      foundBox.innerHTML = '';
      if (!list.length) {
        foundBox.appendChild(el('div', 'sx-empty',
          'No straps found.<br>Put yours on — most only advertise once they detect skin.'));
        return;
      }
      list.forEach(function (d) {
        var r = el('div', 'sx-dev');
        r.innerHTML = '<div class="sx-dn"><div class="sx-n">' + d.name + ' · ' +
          d.address.slice(0, 8) + '</div><div class="sx-d">Heart rate service · ' +
          d.rssi + ' dBm</div></div>';
        r.appendChild(press(el('button', 'sx-pill sx-go', 'PAIR'), function () {
          try { bridge().hrPair(d.address, d.name); } catch (e) {}
          foundBox.innerHTML = '';
          scanBtn.textContent = 'SCAN';
          load(); drawPaired();
        }));
        foundBox.appendChild(r);
      });
    }

    function drawPaired() {
      var st = {};
      try { st = JSON.parse(bridge().hrStatus()); } catch (e) {}
      pairedBox.innerHTML = '';

      if (!st.available) {
        pairedBox.appendChild(el('div', 'sx-empty',
          'Bluetooth is off, or this console has none.<br>Without a strap there is no pulse unless your machine has grips.'));
        return;
      }
      if (!st.address) {
        pairedBox.appendChild(el('div', 'sx-empty',
          'No strap paired.<br>Put yours on and scan.'));
        return;
      }
      var r = el('div', 'sx-dev' + (st.connected ? ' sx-on' : ''));
      var bits = [st.connected ? 'Connected' : 'Not in range'];
      if (st.battery >= 0) bits.push('battery ' + st.battery + '%');
      r.innerHTML = '<div class="sx-dn"><div class="sx-n">' + (st.name || 'Strap') +
        ' · ' + st.address.slice(0, 8) + '</div><div class="sx-d">' + bits.join(' · ') +
        '</div></div><div class="sx-bpm">' + (st.bpm > 0 ? st.bpm : '—') +
        ' <small>bpm</small></div>';
      r.appendChild(press(el('button', 'sx-pill sx-warn', 'FORGET'), function () {
        try { bridge().hrForget(); } catch (e) {}
        load(); drawPaired();
      }));
      pairedBox.appendChild(r);
    }

    drawPaired();
    pane.sxTick = drawPaired;   // live bpm while this section is open
  }

  // --- home assistant ---
  function paneHa(pane) {
    var sc = head(pane, 'Home Assistant',
      'Optional. The treadmill runs perfectly well with none of this set — you lose ' +
      'the history, the dashboards and the talking coach, and nothing else.');

    var g = group('Connection');
    g.appendChild(row('Publish to Home Assistant',
      'Everything below is ignored while this is off.',
      toggle('ha_enabled', !!S.ha_enabled)));
    g.appendChild(row('MQTT broker', 'Host or IP of the broker, not of Home Assistant itself.',
      field('mqtt_host', S.mqtt_host)));
    g.appendChild(row('Port', '1883 plain, 8883 with TLS.',
      field('mqtt_port', S.mqtt_port, true)));
    g.appendChild(row('Username', '', field('mqtt_user', S.mqtt_user)));
    g.appendChild(row('Password', '',
      field('mqtt_pass', S.mqtt_pass_set ? SECRET_MASK : '', false, 'password')));
    g.appendChild(row('Use TLS', 'Off is reasonable on a home network you control.',
      toggle('mqtt_tls', !!S.mqtt_tls)));
    g.appendChild(row('Topic prefix',
      'Change only if stride/ already means something else on your broker.',
      field('mqtt_prefix', S.mqtt_prefix)));

    var stateEl = el('span', 'sx-state', '<i class="sx-dot"></i>Not tested');
    var testWrap = el('div');
    testWrap.style.cssText = 'display:flex;align-items:center';
    stateEl.style.marginRight = '18px';
    testWrap.appendChild(stateEl);
    testWrap.appendChild(press(el('button', 'sx-pill', 'TEST'), function () {
      stateEl.innerHTML = '<i class="sx-dot sx-busy"></i>Connecting…';
      try { bridge().mqttTest(); } catch (e) {}
      setTimeout(drawState, 2500);
    }));
    g.appendChild(row('Test the connection',
      'Connects, publishes discovery, and reports back. Changes nothing else.', testWrap));
    sc.appendChild(g);

    function drawState() {
      var st = {};
      try { st = JSON.parse(bridge().mqttStatus()); } catch (e) {}
      if (!st.enabled) stateEl.innerHTML = '<i class="sx-dot"></i>Not publishing';
      else if (st.connected) stateEl.innerHTML = '<i class="sx-dot sx-ok"></i>Connected';
      else stateEl.innerHTML = '<i class="sx-dot sx-bad"></i>Could not connect';
    }
    drawState();
    pane.sxTick = drawState;
  }

  // --- treadmill ---
  function paneDeck(pane) {
    var sc = head(pane, 'Treadmill',
      'How the console drives the deck. The board\'s own limits always win — these ' +
      'are preferences within them, never overrides of them.');

    var g2 = group('Starting and stopping');
    g2.appendChild(row('Warm-up', 'Skippable. Zero starts every workout at your chosen pace.',
      stepper('warmup_min', S.warmup_min || 0, 0, 10, 1, 'min')));
    g2.appendChild(row('Warm-up speed', 'Also the speed a cool-down eases back to.',
      speedStepper('warmup_kph', S.warmup_kph || 2, 1, 6)));
    g2.appendChild(row('Red button', 'What it does in every workout. During a cool-down it is always STOP.',
      segment('red_button', [['cooldown', 'Cool down'], ['stop', 'Stop']], S.red_button || 'cooldown')));
    g2.appendChild(row('Cool-down', 'Brings your pace down across the whole time, then stops the belt.',
      segment('cooldown_min', [['2', '2 min'], ['3', '3 min'], ['5', '5 min']], String(S.cooldown_min || 2))));
    g2.appendChild(row('How it stops',
      'For PAUSE and STOP. Quick only eases the belt above ' + STRIDE.spd(6) + ' ' + STRIDE.spdUnit() +
      '. The gentler two ease it from any speed.',
      segment('stop_feel', [['quick', 'Quick'], ['gentle', 'Gentle'], ['very_gentle', 'Very gentle']],
        S.stop_feel || 'quick')));
    sc.appendChild(g2);

    var g3 = group('Guided workouts');
    g3.appendChild(row('Incline changes',
      'How fast the deck may move during a plan. Gentler is kinder underfoot, and no ' +
      'plan is ever allowed to move it all at once.',
      segment('incline_rate', [['gentle', 'Gentle'], ['normal', 'Normal'], ['quick', 'Quick']],
        S.incline_rate || 'normal')));
    g3.appendChild(row('Open circuit lap',
      'How long one lap is before the ground repeats. Nothing ends an open circuit but you.',
      stepper('open_lap_min', S.open_lap_min || 20, 5, 45, 5, 'min')));
    sc.appendChild(g3);

    var g4 = group('Reported by the board');
    var lim = { minGrade: 0, maxGrade: 0, minKph: 0, maxKph: 0 };
    try { lim = JSON.parse(bridge().boardLimits()); } catch (e) {}
    g4.appendChild(row('Incline range', 'Read from the machine. Plans are clamped to this.',
      el('div', 'sx-ro', '<b>' + lim.minGrade.toFixed(1) + '</b> to <b>+' +
        lim.maxGrade.toFixed(1) + '</b> %')));
    g4.appendChild(row('Speed range', '',
      el('div', 'sx-ro', '<b>' + STRIDE.spd(lim.minKph) + '</b> to <b>' +
        STRIDE.spd(lim.maxKph) + '</b> ' + STRIDE.spdUnit())));
    sc.appendChild(g4);
  }

  // --- coach ---
  function paneCoach(pane) {
    var sc = head(pane, 'Coach',
      'Marks your kilometres and says something occasionally. It never touches the ' +
      'belt — every pace change is yours.');

    var g = group('');
    g.appendChild(row('Coach', 'Off means a silent workout with no ribbon at all.',
      toggle('coach_on', S.coach_on !== false)));
    g.appendChild(row('How much it talks',
      'Sparing marks kilometres and little else. Chatty adds pace and rhythm observations.',
      segment('coach_talk', [['sparing', 'Sparing'], ['normal', 'Normal'], ['chatty', 'Chatty']],
        S.coach_talk || 'normal')));
    g.appendChild(row('Voice', 'Only affects wording, never what it is willing to say.',
      segment('coach_voice', [
        ['Supportive Friend', 'Supportive'], ['Drill Sergeant', 'Drill sergeant'],
        ['Data Nerd', 'Data nerd'], ['Zen Master', 'Zen']
      ], S.coach_voice || 'Supportive Friend')));
    g.appendChild(row('Home Assistant voice',
      'On lets Home Assistant speak the coach\'s lines aloud (or rewrite them). Off keeps coaching 100% on the console.',
      toggle('coach_remote', S.coach_remote !== false)));
    g.appendChild(row('Announce milestones', 'Marks every kilometre (or mile) with split pacing.',
      toggle('coach_milestones', S.coach_milestones !== false)));
    sc.appendChild(g);
  }

  // --- interface ---
  function paneUi(pane) {
    var sc = head(pane, 'Interface',
      'Seven ways to work out. The treadmill behaves identically in all of them — these ' +
      'change what the screen is made of, not just its colours.');
    var wrap = el('div', 'sx-uis');
    sc.appendChild(wrap);

    var built = [], here = 'original';
    try { built = global.STRIDE.uiList(); } catch (e) {}
    try { here = global.STRIDE.currentUi(); } catch (e) {}
    var meta = (global.STRIDE && global.STRIDE.UI_META) || [];

    meta.forEach(function (u) {
      var ready = built.indexOf(u.id) >= 0;
      var c = el('button', 'sx-uicard' + (u.id === here ? ' sx-on' : '') + (ready ? '' : ' sx-soon'));
      c.innerHTML = '<svg viewBox="0 0 160 100">' + u.sketch + '</svg>' +
        '<div class="sx-un">' + u.name + '</div>' +
        '<div class="sx-ub">' + (ready ? u.blurb : 'not in this build yet') + '</div>';
      // Switching is refused mid-walk by Kotlin, and reloads the WebView — which
      // takes this whole screen with it, so there is nothing to redraw after.
      if (ready && u.id !== here) press(c, function () {
        try { global.Stride.setUi(u.id); } catch (e) {}
      });
      wrap.appendChild(c);
    });
  }

  // --- display ---
  function paneScreen(pane) {
    var sc = head(pane, 'Display',
      'The console is a screen in a room, on all day. These are about living with it ' +
      'rather than working out on it.');

    /* Units live here rather than under Treadmill, where they sat until
       somebody asked on Reddit for an MPH setting that had existed for
       months. It is a question about what the screen says, and this is the
       screen page. The board is metric underneath either way: nothing about
       this reaches the serial link. */
    var gu = group('Units');
    gu.appendChild(row('Distance and speed',
      'Everything on every screen, and everything published. The board stays ' +
      'metric underneath.',
      segment('units', [['km', 'Kilometres'], ['mi', 'Miles']], S.units || 'km')));
    sc.appendChild(gu);

    var g = group('');
    g.appendChild(row('Sleep after',
      'Dims to a clock after this, then turns the backlight off 2 min later. Any tap wakes it.',
      stepper('sleep_min', S.sleep_min || 5, 1, 60, 1, 'min')));
    g.appendChild(row('Clock', '',
      segment('clock_24', [['true', '24 hour'], ['false', '12 hour']],
        String(S.clock_24 !== false))));
    g.appendChild(row('Brightness',
      'Dimmer is easier to live with in a dark room and reads fine at arm\'s length.',
      segment('brightness', [['dim', 'Dim'], ['normal', 'Normal'], ['bright', 'Bright']],
        S.brightness || 'normal')));
    g.appendChild(row('Keep the screen on while working out',
      'Off lets it sleep even mid-workout, which saves the panel on long sessions.',
      toggle('keep_awake', S.keep_awake !== false)));
    sc.appendChild(g);
  }

  // --- about ---
  /* Routes: add one by its code, and take any of them off. Names are changed where
     the route was made, so there is one place for each to be right. */
  var CODE_KEYS = 'BCDFGHJKMNPQRTVWXY234579';
  var codeSays = '', codeTyped = '', fetching = false;

  function drawRoutes() {
    var pane = root && root.querySelector('[data-p="routes"]');
    if (!pane) return;
    var sc = pane.querySelector('.sx-scroll'), at = sc ? sc.scrollTop : 0;
    pane.innerHTML = '';
    paneRoutes(pane);
    pane.querySelector('.sx-scroll').scrollTop = at;
  }

  function fetchCode(code) {
    if (fetching) return;
    fetching = true;
    codeTyped = code;
    codeSays = 'Fetching ' + code + '…';
    drawRoutes();
    try { bridge().fetchRoute(code); } catch (e) { routeFetched({ error: "That didn't work. Try again." }); }
  }

  /* Called by MainActivity when a fetch ends, either way. */
  function routeFetched(r) {
    fetching = false;
    if (r.ok) codeTyped = '';
    codeSays = r.ok ? 'Added ' + r.name + '.' : r.error;
    drawRoutes();
  }

  function paneRoutes(pane) {
    var esc = global.STRIDE.esc, canFetch = has('fetchRoute');
    var sc = head(pane, 'My routes',
      canFetch ? 'Real hills for this treadmill to follow. Make a route at theidea.works/stride/routes, ' +
                 'or type in a code a friend gave you.'
               : 'Real hills for this treadmill to follow.');

    /* Routes also arrive from the phone while this is open. Compared as a string
       and only redrawn on a change, so an idle pane does no DOM work. */
    var seen = '[]', routes = [];
    try { seen = bridge().routes() || '[]'; routes = JSON.parse(seen); } catch (e) {}
    pane.sxTick = function () {
      var now = '[]';
      try { now = bridge().routes() || '[]'; } catch (e) {}
      // Not while a code is being typed: the box would be swapped out underneath it.
      if (now !== seen && !kbTarget) drawRoutes();
    };

    if (canFetch) {
      var g0 = group('');
      var f = el('input', 'sx-fld');
      f.setAttribute('readonly', 'readonly');
      f.setAttribute('maxlength', '7');
      f.setAttribute('placeholder', 'K7Q-M2P');
      f.style.cssText = 'min-width:0;width:220px;font-size:26px;letter-spacing:.08em;text-align:center';
      f.value = codeTyped;
      f.sxKeys = CODE_KEYS;
      f.sxFull = true;
      f.sxTidy = function (v) {
        v = v.toUpperCase().replace(/-/g, '');
        return v.length > 3 ? v.slice(0, 3) + '-' + v.slice(3) : v;
      };
      f.sxCommit = function () {
        codeTyped = f.value;
        if (f.value.length === 7) fetchCode(f.value);
      };
      press(f, function () { if (!fetching) openKeyboard(f); });
      g0.appendChild(row('Enter a code', esc(codeSays || 'Six letters and numbers. It stays on the treadmill, so you only type it once.'), f));
      sc.appendChild(g0);
    }

    var hiddenN = 0;
    try { hiddenN = has('hiddenRoutes') ? bridge().hiddenRoutes() : 0; } catch (e) {}

    if (routes.length) {
      var g = group(routes.length + (routes.length === 1 ? ' route' : ' routes'));
      routes.forEach(function (r) {
        var desc = STRIDE.kmText((r.distance_m || 0) / 1000) + ' · ' + Math.round(r.climb_m || 0) + ' m of climb';
        if (r.code) desc += ' · ' + r.code;
        if (r.difficulty && r.difficulty !== 1) desc += ' · at ' + Math.round(r.difficulty * 100) + '%';
        var ctl = el('div', '', '<span style="color:#39e0ff;margin-right:26px">' + spark(r) + '</span>');
        ctl.style.cssText = 'display:flex;align-items:center';
        if (has('removeRoute')) {
          // Two presses, because a remove button sits where a scrolling thumb does.
          var sure = null, b = el('button', 'sx-pill', 'REMOVE');
          b.style.width = '150px';
          b.style.padding = '0';
          b.addEventListener('click', function () {
            if (sure) {
              clearTimeout(sure);
              try { bridge().removeRoute(r.id); } catch (e) {}
              codeSays = '';
              drawRoutes();
              return;
            }
            b.textContent = 'SURE?';
            b.classList.add('sx-warn');
            sure = setTimeout(function () { sure = null; b.textContent = 'REMOVE'; b.classList.remove('sx-warn'); }, 4000);
          });
          ctl.appendChild(b);
        }
        g.appendChild(row(esc(r.name || 'Route'), desc, ctl));
      });
      sc.appendChild(g);
    }

    if (hiddenN) {
      var g2 = group('');
      g2.appendChild(row(hiddenN + (hiddenN === 1 ? ' route' : ' routes') + ' removed here',
        'Still on the phone or Home Assistant that sent ' + (hiddenN === 1 ? 'it.' : 'them.'),
        press(el('button', 'sx-pill', 'BRING BACK'), function () {
          try { bridge().unhideRoutes(); } catch (e) {}
          drawRoutes();
        })));
      sc.appendChild(g2);
    }
  }

  /* The route's own profile as a small inline SVG — the ground it is, rather
     than a number saying how much of it there is. Segments are
     [startM, endM, incline] triples; the deck runs -3..+12. */
  function spark(r) {
    var segs = r.segments || [];
    if (!segs.length) return '';
    var total = segs[segs.length - 1][1] || 1;
    var pts = [];
    for (var i = 0; i <= 40; i++) {
      var d = i / 40 * total, v = segs[segs.length - 1][2];
      for (var j = 0; j < segs.length; j++) {
        if (d < segs[j][1]) { v = segs[j][2]; break; }
      }
      pts.push((i / 40 * 120).toFixed(1) + ',' +
               (34 - (v + 3) / 15 * 30).toFixed(1));
    }
    return '<svg width="120" height="36" viewBox="0 0 120 36" ' +
           'preserveAspectRatio="none"><polyline points="' + pts.join(' ') +
           '" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  }

  function paneAbout(pane) {
    var sc = head(pane, 'About', 'What this is talking to, and what it is.');
    var a = {};
    try { a = JSON.parse(bridge().about()); } catch (e) {}
    readUpdate();
    if (U.enabled) {
      var card = el('div', 'sx-slot');
      sc.appendChild(card);
      drawUpdateCard(card);
      // The belt stopping, or a check finishing, changes what the card says.
      pane.sxTick = function () { readUpdate(); drawUpdateCard(card); drawOverlay(); };
    }
    var g = group('');
    g.appendChild(row('STRIDE', '', el('div', 'sx-ro', a.version)));
    if (U.enabled) g.appendChild(row('Check for updates',
      'Once a day, over wifi. Installing one always waits for you.',
      toggle('update_check', U.auto)));
    g.appendChild(row('Treadmill board', 'Detected over USB serial at start-up.',
      el('div', 'sx-ro', a.board || '—')));
    g.appendChild(row('Console', '', el('div', 'sx-ro', 'Android ' + a.android)));
    sc.appendChild(g);

    var g2 = group('Starting over');
    g2.appendChild(row('Reset every setting',
      'People, totals and history are kept. Only settings go back to defaults.',
      press(el('button', 'sx-pill sx-warn', 'RESET'), function () {
        try { S = JSON.parse(bridge().resetSettings()); } catch (e) {}
        rebuild();
      })));
    sc.appendChild(g2);
  }

  /* ---- updates -------------------------------------------------------------
     Kotlin does the work and owns the answer (Updater.kt). This draws it: a
     card on the About page, a full screen while STRIDE is updating, and the
     notice on each interface's home screen. */
  var U = {};
  var drawnCard = '', drawnUp = '';

  function readUpdate() {
    if (!has('updateJson')) return;
    try { U = JSON.parse(bridge().updateJson()) || {}; } catch (e) {}
  }
  function call(fn) { try { bridge()[fn](); } catch (e) {} readUpdate(); drawUpdate(); }

  var TROUBLE = {
    internet: "The treadmill couldn't reach GitHub. Check its wifi.",
    date: "The treadmill's date is wrong, and a secure download needs the right one. Set it in Android's settings.",
    secure: "The treadmill couldn't make a secure connection to GitHub.",
    file: "The file didn't match what was published, so it was deleted.",
    signature: "The file wasn't signed with your key, so it was deleted.",
    other: "The file wasn't the treadmill version of STRIDE, so it was deleted.",
    moved: 'The belt or the deck moved, or a workout was open. Make sure everything is still, then try again.',
    board: "The treadmill's motor board stopped answering, so STRIDE couldn't be sure the belt was still.",
    space: 'There is not enough free space on the treadmill.',
    blocked: "This treadmill's Android doesn't allow apps to install updates.",
    permission: 'Android needs to allow STRIDE to install apps.',
    android: "Android couldn't install it."
  };
  var WHY = {
    workout: 'You can update from the home screen, with no workout open.',
    belt: "You can update once the belt has stopped. If nobody is using it, press the treadmill's own Stop button or pull the safety key.",
    deck: 'You can update once the deck has stopped moving.',
    settling: 'Making sure nothing is moving. This takes about 10 seconds.',
    board: "The treadmill's motor board isn't answering, so STRIDE can't be sure the belt is still."
  };

  function mb(n) { return (n / 1e6).toFixed(1); }
  function text(tag, cls, s) { var e = el(tag, cls); e.textContent = s; return e; }

  function checkedText() {
    if (!U.checkedAt) return 'Not checked since STRIDE started.';
    var d = new Date(U.checkedAt), h = d.getHours(), m = ('0' + d.getMinutes()).slice(-2);
    var t = S && S.clock_24 ? h + ':' + m : (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM');
    var today = d.toDateString() === new Date().toDateString();
    return 'Checked ' + (today ? 'today' : 'on ' + d.toDateString().slice(0, 10)) + ' at ' + t + '.';
  }

  function drawUpdateCard(slot) {
    // Redrawn only when it would look different, or a press in progress is lost.
    var key = JSON.stringify([U, currentSection]);
    if (slot.firstChild && key === drawnCard) return;
    drawnCard = key;
    slot.innerHTML = '';
    var c = el('div', 'sx-card'), top = el('div', 'sx-card-top'), words = el('div');
    c.appendChild(top);
    top.appendChild(words);
    function say(title, line) {
      words.appendChild(text('div', 'sx-card-t', title));
      words.appendChild(text('div', 'sx-card-d', line));
    }
    function key_(label, cls, fn) { top.appendChild(press(el('button', 'sx-pill ' + cls, label), fn)); }

    if (U.state === 'checking') {
      say('Looking for updates', 'You have version ' + U.installed + '.');
    } else if (U.error) {
      c.classList.add('sx-bad');
      say(U.available ? "The update didn't install" : "STRIDE couldn't check for updates",
          TROUBLE[U.error] || TROUBLE.android);
      words.appendChild(text('div', 'sx-card-d', "You're still on version " + U.installed + '.'));
      if (U.error === 'permission') key_('ALLOW', '', function () { call('allowUpdates'); });
      else key_('TRY AGAIN', '', function () { 
        // A file that was wrong may have been replaced since, so look again.
        var stale = U.error === 'file' || U.error === 'signature' || U.error === 'other';
        call(U.available && !U.why && !stale ? 'startUpdate' : 'checkUpdate');
       });
    } else if (U.available) {
      say('Version ' + U.version + ' is ready',
          'You have ' + U.installed + '. The download is ' + mb(U.size) + ' MB.');
      if (!U.allowed) {
        key_('ALLOW', 'sx-go', function () { call('allowUpdates'); });
        c.appendChild(text('div', 'sx-why',
          'First, Android needs to allow STRIDE to install apps. Press ALLOW, turn it on, then come back here.'));
      } else if (U.why) {
        var off = el('button', 'sx-pill sx-big sx-off', 'UPDATE');
        off.disabled = true;
        top.appendChild(off);
        c.appendChild(text('div', 'sx-why', WHY[U.why] || WHY.board));
      } else {
        c.classList.add('sx-go');
        key_('UPDATE', 'sx-big', function () { call('startUpdate'); });
      }
      if (U.notes && U.notes.length) {
        var ns = el('div', 'sx-notes');
        U.notes.forEach(function (n) {
          var r = el('div', 'sx-newrow'), w = el('div');
          w.appendChild(text('div', 'sx-newrow-t', n.title));
          if (n.text) w.appendChild(text('div', 'sx-card-d', n.text));
          r.appendChild(w);
          if (n.moves) r.appendChild(el('span', 'sx-moves', 'CHANGES BELT OR DECK'));
          ns.appendChild(r);
        });
        c.appendChild(ns);
      }
    } else {
      say(U.checkedAt ? 'Version ' + U.installed + ' is the newest' : 'Version ' + U.installed, checkedText());
      key_('CHECK NOW', '', function () { call('checkUpdate'); });
    }
    slot.appendChild(c);
  }

  function upStep(n, title, line) {
    var s = el('div', 'sx-up-step');
    s.appendChild(text('div', 'sx-up-n', n));
    s.appendChild(text('div', 'sx-up-t', title));
    s.appendChild(text('div', 'sx-card-d', line));
    return s;
  }

  function busy() { return U.state === 'downloading' || U.state === 'installing'; }

  function drawOverlay() {
    if (!root) return;
    var up = root.querySelector('.sx-up');
    var mode = busy() ? U.state : U.updated ? 'updated' : '';
    up.classList.toggle('sx-on', !!mode);
    if (mode !== drawnUp) {
      drawnUp = mode;
      up.innerHTML = '';
      if (mode === 'updated') {
        var mid = el('div', 'sx-up-mid');
        mid.appendChild(el('div', 'sx-up-ok', '<svg viewBox="0 0 24 24" fill="none" stroke="#5dff9b" ' +
          'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>'));
        mid.appendChild(text('div', 'sx-up-h', "You're on version " + U.installed));
        mid.appendChild(text('div', 'sx-up-d', 'Your people, settings and workouts are still here.'));
        var w = el('div', 'sx-up-warn');
        w.appendChild(text('b', '', U.updatedMoves ? 'This version changes how the belt or deck moves'
                                                   : 'Put the safety key back in'));
        w.appendChild(text('span', '', U.updatedMoves
          ? 'Put the safety key back in, and try it with nobody on the belt: start, change speed, pause and stop. ' +
            'Then start again and pull the safety key.'
          : 'Clip it to yourself before you start, as always.'));
        mid.appendChild(w);
        mid.appendChild(press(el('button', 'sx-pill sx-big', 'GOT IT'), function () {
          call('ackUpdate');
          U.updated = false;
          drawOverlay();
          close();
        }));
        up.appendChild(mid);
      } else if (mode) {
        up.appendChild(text('div', 'sx-up-h',
          mode === 'downloading' ? 'While this downloads' : 'Android will ask you to confirm'));
        up.appendChild(text('div', 'sx-up-d', mode === 'downloading'
          ? 'STRIDE has to close to update itself, so make sure nobody is on the belt.'
          : 'Press INSTALL on its question. STRIDE then closes, and opens again by itself. ' +
            "If it doesn't, tap the STRIDE icon."));
        var steps = el('div', 'sx-up-steps');
        steps.appendChild(upStep(1, 'Step off the belt', 'Stand beside the treadmill until STRIDE is back.'));
        steps.appendChild(upStep(2, 'Take out the safety key', "The belt can't run without it, whatever the screen is doing."));
        steps.appendChild(upStep(3, 'Leave the power on', "Don't switch off at the wall until it finishes."));
        up.appendChild(steps);
        var line = el('div', 'sx-up-line');
        line.appendChild(el('span', 'sx-up-what'));
        line.appendChild(el('span', 'sx-up-got'));
        up.appendChild(line);
        up.appendChild(el('div', 'sx-up-bar', '<i></i>'));
        var foot = el('div', 'sx-up-foot');
        foot.appendChild(press(el('button', 'sx-pill', 'CANCEL'), function () { call('cancelUpdate'); }));
        up.appendChild(foot);
      }
    }
    if (busy()) {
      var part = U.size ? Math.min(1, U.got / U.size) : 0;
      up.querySelector('.sx-up-what').textContent =
        U.state === 'installing' ? 'Waiting for Android'
        : part < 1 ? 'Downloading version ' + U.version : 'Checking the file, and that nothing is moving';
      up.querySelector('.sx-up-got').textContent = mb(U.got) + ' of ' + mb(U.size) + ' MB';
      up.querySelector('.sx-up-bar i').style.width = (part * 100).toFixed(1) + '%';
    }
  }

  function drawUpdate() {
    var b = document.getElementById('btnUpdate');
    if (b) b.style.display = U.enabled && U.available ? '' : 'none';
    if ((busy() || U.updated) && !isOpen()) open('about');
    if (!root) return;
    var nav = root.querySelector('.sx-nav[data-go=about]');
    var dot = nav.querySelector('.sx-new');
    if (U.available && !dot) nav.appendChild(el('span', 'sx-new'));
    if (!U.available && dot) nav.removeChild(dot);
    var slot = root.querySelector('.sx-slot');
    if (slot) drawUpdateCard(slot);
    drawOverlay();
  }

  /** From Kotlin, whenever something about an update changes. */
  function updateChanged(u) { U = u || {}; drawUpdate(); }

  /* Each interface puts the console to sleep after a few idle minutes, and
     closes this screen first. An update is not idle. */
  setInterval(function () {
    if (!busy()) return;
    var e = document.createEvent('Event');
    e.initEvent('mousedown', false, false);
    document.dispatchEvent(e);
  }, 30000);

  /* After the interface's own script, which makes the bridge in a browser. */
  global.addEventListener('load', function () { readUpdate(); drawUpdate(); });

  /* ---- build ------------------------------------------------------------- */
  var currentSection = 'people';

  function rebuild() {
    load();
    var panel = root.querySelector('.sx-panel');
    panel.innerHTML = '';
    SECTIONS.forEach(function (s) {
      var pane = el('div', 'sx-pane' + (s[0] === currentSection ? ' sx-on' : ''));
      pane.setAttribute('data-p', s[0]);
      s[2](pane);
      panel.appendChild(pane);
    });
    [].forEach.call(root.querySelectorAll('.sx-nav'), function (n) {
      n.classList.toggle('sx-on', n.getAttribute('data-go') === currentSection);
    });
  }

  /**
   * Built inside a shadow root, which is the only thing that actually works.
   *
   * The first device build rendered as a 160px column of shrink-wrapped pills.
   * `original.html` carries a bare `button { flex:1; max-width:160px;
   * height:76px; border-radius:38px }` for its own big touch targets, and a
   * bare element selector reaches anything in the document — including a
   * settings screen injected into it. Prefixing every class `sx-` prevented
   * *collisions*; it does nothing about inheritance from element selectors.
   *
   * And it would have been a different wrong shape in each of the five UIs,
   * one of which is a light theme, so there was no set of overrides to write.
   *
   * A shadow root is a real boundary: page rules do not cross it. Only
   * inherited properties do, which `:host{all:initial}` stops. Chromium 83 has
   * had `attachShadow` since long before it — but if it is ever missing, this
   * falls back to appending in the light DOM, which is the old broken-looking
   * behaviour rather than no settings screen at all.
   */
  /* No shadow root (Chromium 51 on Android 7 consoles): prefix every rule with
     #stride-settings so it outranks bare element selectors from the host UI,
     and reset leaked button styles (e.g. original.html's pill rules). */
  function scopedCss() {
    var P = '#stride-settings ';
    var out = CSS.replace(/(^|\})([^{}@]+)\{/g, function (m, close, sel) {
      if (/^\s*(from|to|[\d.%,\s]+)\s*$/.test(sel)) return m;
      return close + sel.split(',').map(function (x) {
        x = x.trim();
        return x === ':host' ? P.trim() : P + x;
      }).join(',') + '{';
    });
    return P + 'button{flex:none;max-width:none;min-width:0;height:auto;margin:0;' +
      'border-radius:0;letter-spacing:normal;text-transform:none;font-size:inherit;' +
      'color:inherit;transition:none;touch-action:manipulation;animation:none}' +
      P + 'button:active{transform:none}' +
      P + '.sx-root{letter-spacing:normal;text-transform:none;line-height:normal;' +
      'font-size:16px;text-align:left}' + out;
  }

  function build() {
    if (root) return;

    var host = el('div');
    host.id = 'stride-settings';
    // Positioning lives on the host, inline, where no page rule can reach it.
    host.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;' +
                         'z-index:9000;display:none';
    document.body.appendChild(host);

    var mount = host;
    if (host.attachShadow) mount = host.attachShadow({ mode: 'open' });

    var style = document.createElement('style');
    style.textContent = mount === host ? scopedCss() : CSS;
    mount.appendChild(style);

    shadowHost = host;
    root = el('div', 'sx-root');

    var rail = el('div', 'sx-rail');
    rail.appendChild(el('div', 'sx-title', 'Settings'));
    var navs = el('div', 'sx-navs');
    SECTIONS.forEach(function (s) {
      var b = el('button', 'sx-nav' + (s[0] === currentSection ? ' sx-on' : ''));
      b.setAttribute('data-go', s[0]);
      b.innerHTML = '<svg class="sx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' +
        ICONS[s[0]] + '"/></svg><span>' + s[1] + '</span>';
      press(b, function () {
        currentSection = s[0];
        [].forEach.call(navs.children, function (c) { c.classList.remove('sx-on'); });
        b.classList.add('sx-on');
        [].forEach.call(root.querySelectorAll('.sx-pane'), function (p) {
          p.classList.toggle('sx-on', p.getAttribute('data-p') === s[0]);
        });
      });
      navs.appendChild(b);
    });
    rail.appendChild(navs);

    var foot = el('div', 'sx-foot');
    foot.appendChild(press(el('button', 'sx-close', 'CLOSE'), close));
    rail.appendChild(foot);

    root.appendChild(rail);
    root.appendChild(el('div', 'sx-panel'));
    root.appendChild(el('div', 'sx-up'));
    mount.appendChild(root);
  }

  function open(section) {
    build();
    if (typeof section === 'string') currentSection = section;
    rebuild();
    shadowHost.style.display = 'block';
    readUpdate();
    drawUpdate();
    // Only the visible section ticks — polling a bridge for a heart rate while
    // looking at the broker settings is work nobody asked for.
    poll = setInterval(function () {
      var pane = root.querySelector('.sx-pane.sx-on');
      if (pane && pane.sxTick) pane.sxTick();
    }, 1200);
  }

  function close() {
    if (!shadowHost) return;
    closeKeyboard();
    if (has('stravaClose')) { try { bridge().stravaClose(); } catch (e) {} }
    shadowHost.style.display = 'none';
    if (poll) { clearInterval(poll); poll = null; }
    // The host document may be showing something this screen just changed —
    // the welcome screen's list of people, most obviously. It cannot know that
    // without being told, and polling for it would be worse.
    try {
      document.dispatchEvent(new CustomEvent('stride-settings-closed'));
    } catch (e) {
      // Chromium 83 has CustomEvent; a host without it simply misses the hint.
    }
  }

  function isOpen() { return !!shadowHost && shadowHost.style.display !== 'none'; }

  global.STRIDE_SETTINGS = { open: open, close: close, isOpen: isOpen, routeFetched: routeFetched,
                             updateChanged: updateChanged };
})(this);
