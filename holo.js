// Solih gologrammasi — jonli suhbat ekranidagi personaj. 2026-12-07: Abdulloh talabi bilan ÖĞRIDAN (frontal) köriniş.
// Etalon rasmi qatlamlarga ajratilgan (tana, bosh, qöl) va kod bilan jonlantirilgan:
// nafas, nur oqimi, halo, soat, kartalar (bugungi haqiqiy vazifalar) va nur mimikasi.
// Oğiz Solihning HAQIQIY ovoziga qarab oçiladi (AnalyserNode). His-tuyğu va imo-işora
// Solihning gapidan (matn) va suhbat holatidan avtomatik tanlanadi — qöşimça AI sörovi yöq.
// Foydalaniş (suhbat.js): SolihHolo.mount(el), .state(s), .level(fn), .say(matn), .gesture(nom), .cards(röyxat), .pause(bool)
(function () {
  const W = 1024, H = 1536;
  const CROP = { x: 150, y: 90, w: 724, h: 1375 }; // ekranda körinadigan qism (personaj + disk)
  // Etalon rasmi (1024×1536) qatlamlari: bosh va qöl alohida harakatlanadi, qolgani — base
  const HEAD = { x: 400, y: 95, w: 225, h: 280, ox: 112, oy: 260 };   // pivot — böyin
  const ARM = { x: 640, y: 430, w: 230, h: 735, ox: 60, oy: 40 };     // pivot — yelka
  const PAD = { cx: 512, cy: 1385 };                                  // proyektor diski
  const NS = 'http://www.w3.org/2000/svg';
  const f1 = (n) => n.toFixed(1);

  // ---------- Uslub ----------
  const CSS = [
    '.holo-stage{position:relative;width:100%;height:clamp(250px,48vh,520px);overflow:hidden;flex:none;contain:strict}',
    '.holo-stage .holo{position:absolute;left:0;top:0;width:1024px;height:1536px;transform-origin:0 0}',
    '.holo-stage .glow{position:absolute;inset:0;mix-blend-mode:screen}',
    '.holo-stage .glow>*,.holo-stage .part>*{position:absolute}',
    '.holo-stage img{display:block;user-select:none;-webkit-user-select:none;pointer-events:none}',
    '.holo-stage .glow>img,.holo-stage .glow>canvas,.holo-stage .glow>.part,.holo-stage .glow>.scan{mix-blend-mode:screen}',
    '.holo-stage .bgfill{position:absolute;left:-600px;right:-600px;top:-600px;bottom:-600px;background:#001936}',
    '.talk.has-holo{background:#001936}',
    '.holo-stage .part{will-change:transform}',
    '.holo-stage .scan{inset:0;pointer-events:none;background:repeating-linear-gradient(to bottom,rgba(123,189,232,.035) 0 2px,transparent 2px 7px);-webkit-mask-image:radial-gradient(closest-side,#000 60%,transparent);mask-image:radial-gradient(closest-side,#000 60%,transparent)}',
    '.holo-stage .fx{left:0;top:0;pointer-events:none}',
    '.holo-stage .face path{fill:#F2FAFF}',
    '.holo-stage .face g{filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 10px #BDD8E9) drop-shadow(0 0 22px #7BBDE8)}',
    '.holo-stage .hcards{position:absolute;right:8px;top:13%;width:clamp(96px,27%,150px);display:flex;flex-direction:column;gap:9px;z-index:2}',
    '.holo-stage .card{white-space:nowrap;display:flex;align-items:center;gap:7px;padding:6px 8px;border-radius:10px;border:1.5px solid #6fd0ff;background:linear-gradient(180deg,rgba(40,140,230,.30),rgba(20,90,180,.20));box-shadow:0 0 10px rgba(90,190,255,.6),inset 0 0 8px rgba(90,190,255,.3);color:#e8f7ff;font:500 11px/1.2 Inter,system-ui,sans-serif;transition:box-shadow .3s,opacity .4s;overflow:hidden}',
    '.holo-stage .card:nth-child(2){margin-left:12px}',
    '.holo-stage .card i{width:9px;height:9px;border-radius:50%;background:#bfeaff;box-shadow:0 0 6px #7fd4ff;flex:none}',
    '.holo-stage .card.done i{background:transparent;border:1.5px solid #bfeaff}',
    '.holo-stage .card div{min-width:0}',
    '.holo-stage .card b{display:block;font-weight:700;font-size:12.5px;color:#8fdcff}',
    '.holo-stage .card span{display:block;overflow:hidden;text-overflow:ellipsis}',
    '.holo-stage .hclock{position:absolute;left:10px;top:15%;width:clamp(44px,14%,64px);z-index:2;filter:drop-shadow(0 0 6px #6fd0ff)}',
    '.holo-stage .card.hi{box-shadow:0 0 34px rgba(120,210,255,1),inset 0 0 22px rgba(120,210,255,.5)}',
    '.holo-stage .card.off{opacity:0}',
    '.talk.has-holo .talk-orb-wrap{padding:4px 0 6px;gap:8px}',
    '.talk.has-holo .talk-orb{width:84px;height:84px}',
    '.talk.has-holo .talk-orb::after{inset:-8px}',
    '.talk.has-holo .talk-orb .i{width:30px;height:30px}',
    '.talk.has-holo .talk-log{min-height:0}',
    '@media (prefers-reduced-motion:reduce){.holo-stage *{transition:none!important}}'
  ].join('\n');

  // ---------- Mimika (Mimika 2.0 geometriyasi, bosh qatlami koordinatalarida) ----------
  const FACE = { ox: 112, oy: 133, R: 80, yaw: 0, roll: 0, eyeU: 31.5, mouthV: 64 }; // öğridan: köz çizigi rasmda y=228
  const S = FACE.R / 52;
  const EMO = {
    calm: { rx: 5, t: 10, b: 10, ang: 0, w: 11, c: 4, c2: 1, glow: 1 },
    listen: { rx: 5.6, t: 12, b: 12, ang: -2, w: 8, c: 2.4, c2: 0.6, glow: 1.05 },
    happy: { rx: 6.2, t: 11, b: -4, ang: 0, w: 14, c: 14, c2: 6.4, glow: 1.25 },
    think: { rx: 5.5, t: 4.5, b: 4, ang: 0, w: 7, c: 1, c2: -1, glow: 0.95 },
    worry: { rx: 4.6, t: 9, b: 9, ang: 14, w: 10, c: -5, c2: -7.5, glow: 0.75 },
    surprise: { rx: 7, t: 15, b: 15, ang: 0, w: 5, c: 7, c2: -7, glow: 1.3 },
    serious: { rx: 6, t: 6, b: 8, ang: -10, w: 11, c: 0.8, c2: -0.8, glow: 0.95 }
  };
  const FK = ['rx', 't', 'b', 'ang', 'w', 'c', 'c2', 'glow'];
  function facePath(pts) {
    const p = pts.map(function (q) {
      const x = FACE.R * Math.sin(q[0] / FACE.R + FACE.yaw) - FACE.R * Math.sin(FACE.yaw);
      return [FACE.ox + x * Math.cos(FACE.roll) - q[1] * Math.sin(FACE.roll), FACE.oy + x * Math.sin(FACE.roll) + q[1] * Math.cos(FACE.roll)];
    });
    return 'M' + f1(p[0][0]) + ' ' + f1(p[0][1]) + 'Q' + f1(p[1][0]) + ' ' + f1(p[1][1]) + ' ' + f1(p[2][0]) + ' ' + f1(p[2][1]) +
      'Q' + f1(p[3][0]) + ' ' + f1(p[3][1]) + ' ' + f1(p[0][0]) + ' ' + f1(p[0][1]) + 'Z';
  }
  function eye(cu, cv, rx, t, b, a) {
    const s = Math.sin(a), c = Math.cos(a);
    return facePath([[-rx, 0], [0, -t], [rx, 0], [0, b]].map(function (q) { return [cu + q[0] * c - q[1] * s, cv + q[0] * s + q[1] * c]; }));
  }
  function mouth(cu, cv, w, c, c2) { const top = Math.min(c, c2), bot = Math.max(c, c2); return facePath([[cu - w, cv], [cu, cv + bot], [cu + w, cv], [cu, cv + top]]); }

  // ---------- Imo-işoralar (bosh, qöl, tana) ----------
  const env = function (t) { return Math.sin(Math.PI * Math.min(1, Math.max(0, t))); };
  const ACTS = {
    point: { dur: 2.2, emo: 'happy', f: function (t) { return { arm: { r: -9 * env(t) }, head: { r: 3 * env(t), x: 4 * env(t) }, cards: env(t) }; } },
    think: { dur: 3, emo: 'think', f: function (t) { return { head: { r: -7 * env(t), y: -3 * env(t) }, arm: { r: 7 * env(t) } }; } },
    nod: { dur: 1.6, f: function (t) { const n = Math.sin(t * Math.PI * 6) * env(t); return { head: { y: 9 * Math.max(0, n), sy: 1 - 0.035 * Math.max(0, n) } }; } },
    shake: { dur: 1.6, f: function (t) { const n = Math.sin(t * Math.PI * 6) * env(t); return { head: { x: 9 * n, sx: 1 - 0.03 * Math.abs(n), r: 1.5 * n } }; } },
    agree: { dur: 2, emo: 'happy', f: function (t) { const n = Math.sin(t * Math.PI * 4) * env(t); return { head: { y: 7 * Math.max(0, n), r: 2 * env(t) }, arm: { r: -4 * env(t) } }; } },
    happy: { dur: 2.2, emo: 'happy', f: function (t) { return { body: { y: -8 * Math.abs(Math.sin(t * Math.PI * 3)) * env(t) }, arm: { r: -6 * Math.sin(t * Math.PI * 4) * env(t) }, head: { r: 3 * env(t) }, glow: 0.25 * env(t) }; } },
    doubt: { dur: 2.4, emo: 'worry', f: function (t) { const n = Math.sin(t * Math.PI * 4) * env(t); return { head: { r: -5 * env(t) + 2 * n, x: 4 * n }, arm: { r: 8 * env(t) } }; } },
    greet: { dur: 2.4, emo: 'happy', f: function (t) { return { arm: { r: -6 * env(t) + 11 * Math.sin(t * Math.PI * 6) * env(t) }, head: { r: 4 * env(t) } }; } },
    shrug: { dur: 1.8, emo: 'surprise', f: function (t) { return { body: { y: -10 * env(t) }, head: { y: 6 * env(t) }, arm: { r: 6 * env(t) } }; } }
  };

  // Solihning gapidan his-tuyğu va imo-işora (yangi va eski alifbo)
  const MOODS = [
    ['happy', /(z[öo]'?r|barakalla|ajoyib|xursand|tabrik|qoyil|zavq|yaxşi bö|yaxshi bo|mazza)/i],
    ['worry', /(afsus|ke[çc]h?ik|xavotir|qiyin|muammo|uzr|ke[çc]h?irasiz|[çc]h?ar[çc]h?a|kasal|ötib ketdi|o'tib ketdi)/i],
    ['surprise', /(voy|rostdanmi|nahotki|hayron|qiziq-a)/i],
    ['serious', /(muhim|diqqat|unutmang|şart|shart|albatta qiling|e'tibor)/i],
    ['think', /(menimça|menimcha|öylab|o'ylab|balki|ehtimol|keling,? körib|ko'rib çiq)/i]
  ];
  const GESTURES = [
    ['nod', /^\s*(ha|albatta|xöp|xop|töğri|to'g'ri|mayli|bö?ldi|bo'ldi)\b/i],
    ['shake', /^\s*(yöq|yo'q|afsus)\b/i],
    ['greet', /(assalomu|salom|xayrli (tong|kun|keç))/i],
    ['point', /(\b\d{1,2}[:.]\d{2}\b|bugungi reja|rejangiz|vazifa)/i]
  ];

  let root = null, holo = null, glow = null, raf = 0, paused = false, mounted = false;
  let parts = {};
  let act = null, actT = 0, baseEmo = 'calm', moodEmo = null, moodUntil = 0;
  let talking = false, levelFn = null, amp = 0, blink = 1, blinkT = -1, nextBlink = 1.5, glitch = 0;
  let lastGesture = 0, T = 0, last = 0, lastDraw = 0;
  let minFrame = 16, slowAvg = 16, lite = false; // 60 fps maqsad; sekinlaşsa 30 fps va kam zarra
  function setLite() { lite = true; minFrame = 33; P = P.slice(0, 70); }
  // Paydo bölis («şişadan çiqqan jin»): diskdan nur, tana pastdan yuqoriga buralib şakllanadi, oxirida yuz yonadi
  const INTRO_SEC = 3.2;
  let intro = -1; // -1 — tugagan, 0..1 — jarayon
  const SPIRAL = [];
  for (let i = 0; i < 90; i++) SPIRAL.push({ a: Math.random() * Math.PI * 2, h: Math.random(), sp: 2 + Math.random() * 3, v: 0.25 + Math.random() * 0.5, s: 1.5 + Math.random() * 3 });
  const fp = Object.assign({}, EMO.calm);
  const orbs = [{ cx: 512, cy: 165, rx: 212, ry: 36, rot: 0, n: 4, sp: 0.35 }, { cx: 512, cy: 230, rx: 202, ry: 40, rot: 0, n: 3, sp: -0.5 }];
  let P = [];

  function mk(tag, attrs, parent, svg) {
    const e = svg ? document.createElementNS(NS, tag) : document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(e);
    return e;
  }

  function build() {
    if (!document.getElementById('holoCss')) { const st = mk('style', { id: 'holoCss' }, document.head); st.textContent = CSS; }
    root = mk('div', { class: 'holo-stage', 'aria-hidden': 'true' });
    holo = mk('div', { class: 'holo' }, root);
    mk('div', { class: 'bgfill' }, holo); // etalon foni: rasm «screen» bilan aynan şu rangga yiğiladi
    glow = mk('div', { class: 'glow' }, holo);
    parts.base = mk('img', { src: 'holo/base.jpg', alt: '', style: 'left:0;top:0;width:1024px;height:1536px' }, glow);
    parts.flow = mk('canvas', { width: W, height: H, style: 'left:0;top:0;width:1024px;height:1536px' }, glow);
    // Halo, disk halqasi va kartalar orbitasi
    const fx = mk('svg', { class: 'fx', viewBox: '0 0 1024 1536', width: W, height: H }, glow, true);
    const defs = mk('defs', {}, fx, true);
    const rg = mk('radialGradient', { id: 'holoDot' }, defs, true);
    mk('stop', { offset: '0', 'stop-color': '#ffffff' }, rg, true);
    mk('stop', { offset: '.35', 'stop-color': '#bfeaff' }, rg, true);
    mk('stop', { offset: '1', 'stop-color': '#3fa9ff', 'stop-opacity': '0' }, rg, true);
    parts.pad = mk('ellipse', { cx: PAD.cx, cy: PAD.cy, rx: 205, ry: 34, fill: 'none', stroke: '#c8f0ff', 'stroke-width': 5 }, fx, true);
    parts.halo = [];
    orbs.forEach(function (o) { const l = []; for (let j = 0; j < o.n; j++) l.push(mk('circle', { r: j ? 7 : 11, fill: 'url(#holoDot)' }, fx, true)); parts.halo.push(l); });
    // Qöl va bosh (mimika bilan)
    const box = function (b) { return 'left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.w + 'px;height:' + b.h + 'px;transform-origin:' + b.ox + 'px ' + b.oy + 'px'; };
    parts.arm = mk('div', { class: 'part', style: box(ARM) }, glow);
    mk('img', { src: 'holo/arm.jpg', alt: '', style: 'left:0;top:0;width:' + ARM.w + 'px;height:' + ARM.h + 'px' }, parts.arm);
    parts.head = mk('div', { class: 'part', style: box(HEAD) }, glow);
    mk('img', { src: 'holo/head.jpg', alt: '', style: 'left:0;top:0;width:' + HEAD.w + 'px;height:' + HEAD.h + 'px' }, parts.head);
    const face = mk('svg', { class: 'face', viewBox: '0 0 ' + HEAD.w + ' ' + HEAD.h, width: HEAD.w, height: HEAD.h, style: 'left:0;top:0;overflow:visible' }, parts.head, true);
    const g = mk('g', {}, face, true);
    parts.faceG = face;
    parts.eL = mk('path', {}, g, true); parts.eR = mk('path', {}, g, true); parts.mo = mk('path', {}, g, true);
    mk('div', { class: 'scan' }, glow);
    // Soat va kartalar — sahna ustida, oddiy ölçamda (telefonda öqiladigan bölsin)
    const ck = mk('svg', { class: 'hclock', viewBox: '-4 -4 208 208' }, root, true);
    parts.clock = ck;
    mk('circle', { cx: 100, cy: 100, r: 72, fill: 'rgba(20,90,180,.18)', stroke: '#bfeaff', 'stroke-width': 7 }, ck, true);
    mk('circle', { cx: 100, cy: 100, r: 88, fill: 'none', stroke: '#6fc8ff', 'stroke-width': 2, 'stroke-dasharray': '2 9', opacity: '.6' }, ck, true);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, r1 = i % 3 ? 60 : 54;
      mk('line', { x1: 100 + Math.sin(a) * r1, y1: 100 - Math.cos(a) * r1, x2: 100 + Math.sin(a) * 66, y2: 100 - Math.cos(a) * 66, stroke: '#bfeaff', 'stroke-width': i % 3 ? 2 : 5, 'stroke-linecap': 'round' }, ck, true);
    }
    parts.hh = mk('line', { x1: 100, y1: 100, x2: 100, y2: 60, stroke: '#e8f7ff', 'stroke-width': 7, 'stroke-linecap': 'round' }, ck, true);
    parts.mh = mk('line', { x1: 100, y1: 100, x2: 100, y2: 44, stroke: '#e8f7ff', 'stroke-width': 5, 'stroke-linecap': 'round' }, ck, true);
    mk('circle', { cx: 100, cy: 100, r: 7, fill: '#e8f7ff' }, ck, true);
    const hc = mk('div', { class: 'hcards' }, root);
    parts.cards = [0, 1, 2].map(function () {
      const c = mk('div', { class: 'card off' }, hc);
      mk('i', {}, c); const d = mk('div', {}, c); mk('b', {}, d); mk('span', {}, d);
      return c;
    });
    parts.ctx = parts.flow.getContext('2d');
    P = [];
    for (let i = 0; i < 150; i++) {
      const x0 = 345 + Math.random() * 335;
      P.push({ x: 512 + (x0 - 512) * (0.55 + Math.random() * 0.45), y: 830 + Math.random() * 480, v: 90 + Math.random() * 160, l: 14 + Math.random() * 46, a: 0.25 + Math.random() * 0.75, w: Math.random() < 0.2 ? 3 : 2 });
    }
  }

  // Sahnaga moslaş: körinadigan qism (CROP) to'liq sığadi, markazda
  function fit() {
    if (!root) return;
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    const k = Math.min(w / CROP.w, h / CROP.h);
    const tx = (w - CROP.w * k) / 2 - CROP.x * k, ty = (h - CROP.h * k) / 2 - CROP.y * k;
    holo.style.transform = 'translate(' + f1(tx) + 'px,' + f1(ty) + 'px) scale(' + k.toFixed(4) + ')';
  }

  function tf(o) {
    o = o || {};
    return 'translate(' + f1(o.x || 0) + 'px,' + f1(o.y || 0) + 'px) rotate(' + (o.r || 0).toFixed(2) + 'deg) scale(' + (o.sx || 1).toFixed(3) + ',' + (o.sy || 1).toFixed(3) + ')';
  }

  // Ovoz balandligi (0..1): suhbat.js bergan AnalyserNode'dan
  const buf = new Uint8Array(512);
  function readLevel() {
    if (!levelFn) return 0;
    try {
      const an = levelFn();
      if (!an) return 0;
      an.getByteTimeDomainData(buf);
      let s = 0;
      for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; }
      const rms = Math.sqrt(s / buf.length);
      return Math.min(1, Math.max(0, (rms - 0.01) * 7));
    } catch (e) { return 0; }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - lastDraw < minFrame) return;
    // Unumdorlik: kadrlar sekinlaşsa (telefon band yoki qiziyapti) — yengil rejimga ötamiz
    if (lastDraw) { slowAvg = slowAvg * 0.95 + (now - lastDraw) * 0.05; if (!lite && slowAvg > 28 && T > 4) setLite(); }
    lastDraw = now;
    const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now; T += dt;
    let m = {};
    if (intro >= 0) { intro += dt / INTRO_SEC; if (intro >= 1) { intro = -1; endIntro(); } }
    if (act) { const A = ACTS[act]; actT += dt / A.dur; m = A.f(actT); if (actT >= 1) { act = null; m = {}; } }
    const A = act ? ACTS[act] : null;
    if (moodEmo && T > moodUntil) moodEmo = null;
    const emo = (A && A.emo) || moodEmo || baseEmo;
    // Oğiz: haqiqiy ovoz
    const target = talking ? readLevel() : 0;
    amp += (target - amp) * (1 - Math.pow(target > amp ? 0.0005 : 0.01, dt));
    const br = Math.sin(T * 1.6), sw = Math.sin(T * 0.7);
    const body = m.body || {}, hm = m.head || {}, am = m.arm || {};
    const by = 3 * br + (body.y || 0);
    const th = talking ? { r: 1.6 * Math.sin(T * 5.3) * amp, y: 2.5 * amp } : { r: 0, y: 0 };
    const ta = talking ? 3.5 * Math.sin(T * 2.4) * Math.min(1, amp * 2) + 2 * amp : 0;
    const bt = 'translateY(' + f1(by) + 'px)';
    parts.base.style.transform = bt; parts.flow.style.transform = bt;
    parts.head.style.transform = tf({ x: hm.x, y: by + (hm.y || 0) + th.y, r: 1.2 * sw + (hm.r || 0) + th.r, sx: hm.sx, sy: hm.sy });
    parts.arm.style.transform = tf({ y: by, r: 1.6 * Math.sin(T * 1.1) + (am.r || 0) + ta });
    parts.cards.forEach(function (c, i) {
      c.style.transform = 'translateY(' + f1(Math.sin(T * 1.3 + i * 1.7) * 6) + 'px)' + (m.cards ? ' scale(' + (1 + 0.05 * m.cards).toFixed(3) + ')' : '');
      c.classList.toggle('hi', !!m.cards && m.cards > 0.3);
    });
    // Mimika
    const tg = EMO[emo], k = 1 - Math.pow(0.003, dt);
    FK.forEach(function (key) { fp[key] += (tg[key] - fp[key]) * k; });
    if (blinkT < 0 && T > nextBlink) blinkT = 0;
    if (blinkT >= 0) {
      blinkT += dt; const b = blinkT / 0.15;
      blink = b < 0.5 ? 1 - b * 1.85 : b < 1 ? 0.075 + (b - 0.5) * 1.85 : 1;
      if (b >= 1) { blink = 1; blinkT = -1; nextBlink = T + 2.5 + Math.random() * 3.5; }
    }
    const a = fp.ang * Math.PI / 180;
    parts.eL.setAttribute('d', eye(-FACE.eyeU, 0, fp.rx * S, fp.t * S * blink, fp.b * S * blink, -a));
    parts.eR.setAttribute('d', eye(FACE.eyeU, 0, fp.rx * S, fp.t * S * blink, fp.b * S * blink, a));
    parts.mo.setAttribute('d', mouth(0, FACE.mouthV, (fp.w - amp * 2) * S, (fp.c + amp * 7) * S, (fp.c2 - amp * 8) * S));
    // Yorqinlik, miltillaş, glitch
    glitch = Math.max(0, glitch - dt);
    const flick = (Math.random() < 0.012 ? 0.75 : 1) * (1 + (m.glow || 0)) * (1 + amp * 0.12);
    glow.style.filter = 'brightness(' + (fp.glow * flick).toFixed(3) + ')' + (glitch > 0 ? ' hue-rotate(' + (Math.random() * 20 - 10).toFixed(0) + 'deg)' : '');
    parts.head.style.opacity = glitch > 0 && Math.random() < 0.3 ? 0.6 : 1;
    // Halo
    orbs.forEach(function (o, i) {
      for (let j = 0; j < o.n; j++) {
        const t = T * o.sp + j / o.n * Math.PI * 2, x = Math.cos(t) * o.rx, y = Math.sin(t) * o.ry, r = o.rot * Math.PI / 180;
        const el = parts.halo[i][j];
        el.setAttribute('cx', f1(o.cx + x * Math.cos(r) - y * Math.sin(r)));
        el.setAttribute('cy', f1(o.cy + by + x * Math.sin(r) + y * Math.cos(r)));
        el.setAttribute('opacity', (0.55 + 0.45 * Math.sin(t)).toFixed(2));
      }
    });
    parts.pad.setAttribute('opacity', (0.35 + 0.3 * Math.sin(T * 2.2) + amp * 0.3).toFixed(2));
    // Nur oqimi
    const cx = parts.ctx;
    cx.clearRect(0, 0, W, H);
    cx.lineCap = 'round';
    P.forEach(function (p) {
      if (lite && p.w > 2) return;
      p.y += p.v * dt * (1 + amp * 0.8); if (p.y > 1345) p.y = 830 + Math.random() * 40;
      const f = Math.min(1, (p.y - 830) / 80) * Math.min(1, (1350 - p.y) / 70);
      cx.strokeStyle = 'rgba(150,215,255,' + (p.a * f * 0.8).toFixed(3) + ')'; cx.lineWidth = p.w;
      cx.beginPath(); cx.moveTo(p.x, p.y - p.l); cx.lineTo(p.x, p.y); cx.stroke();
    });
    if (intro >= 0) drawIntro(cx, intro);
    // Soat
    const d = new Date();
    parts.hh.setAttribute('transform', 'rotate(' + ((d.getHours() % 12) * 30 + d.getMinutes() * 0.5) + ' 100 100)');
    parts.mh.setAttribute('transform', 'rotate(' + (d.getMinutes() * 6) + ' 100 100)');
  }

  const sm = function (a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /** Paydo bölis kadri: p = 0..1 */
  function drawIntro(cx, p) {
    // 1) 0–0.18: faqat disk yonadi; 2) 0.15–0.85: tana pastdan yuqoriga şakllanadi (tor → keng); 3) 0.8–1: yuz, kartalar, soat
    const rise = sm(0.15, 0.85, p);
    const edge = 1450 - rise * 1380;                 // şakllaniş çizigi (y)
    const pct = function (y) { return (y / H * 100).toFixed(2) + '%'; };
    const mask = 'linear-gradient(to bottom, transparent ' + pct(edge - 90) + ', #000 ' + pct(edge + 10) + ')';
    glow.style.webkitMaskImage = mask; glow.style.maskImage = mask;
    const sx = 0.45 + 0.55 * sm(0.1, 0.9, p);
    glow.style.transformOrigin = PAD.cx + 'px ' + PAD.cy + 'px';
    glow.style.transform = 'scale(' + sx.toFixed(3) + ',' + (0.9 + 0.1 * sm(0.1, 0.9, p)).toFixed(3) + ')';
    const late = sm(0.8, 1, p);
    parts.faceG.style.opacity = late.toFixed(2);
    parts.clock.style.opacity = late.toFixed(2);
    parts.cards.forEach(function (c, i) { c.style.opacity = c.classList.contains('off') ? '' : sm(0.82 + i * 0.05, 0.95 + i * 0.05, p).toFixed(2); });
    // Disk pulsi va miltillaş
    glow.style.filter = 'brightness(' + (1.15 + 0.5 * (1 - rise) * (Math.random() < 0.15 ? 0.4 : 1)).toFixed(2) + ')';
    // Buralib köţariladigan nur zarralari (jin tutuni)
    const top = Math.max(edge, 120);
    SPIRAL.forEach(function (q) {
      q.h += q.v * 0.03; if (q.h > 1) q.h = 0;
      q.a += q.sp * 0.03;
      const y = PAD.cy - q.h * (PAD.cy - top);
      const r = 30 + q.h * 230 * sx;
      const x = PAD.cx + Math.cos(q.a) * r;
      const al = Math.sin(Math.PI * q.h) * (1 - late);
      cx.fillStyle = 'rgba(190,235,255,' + al.toFixed(3) + ')';
      cx.beginPath(); cx.arc(x, y + Math.sin(q.a) * r * 0.18, q.s, 0, Math.PI * 2); cx.fill();
    });
    // Şakllaniş çizigidagi yorqin halqa
    if (rise > 0 && rise < 1) {
      cx.strokeStyle = 'rgba(200,240,255,' + (0.8 * (1 - late)).toFixed(2) + ')';
      cx.lineWidth = 6;
      cx.beginPath(); cx.ellipse(PAD.cx, edge, 280 * sx, 24, 0, 0, Math.PI * 2); cx.stroke();
    }
  }

  function endIntro() {
    glow.style.webkitMaskImage = ''; glow.style.maskImage = '';
    glow.style.transform = '';
    parts.faceG.style.opacity = ''; parts.clock.style.opacity = '';
    parts.cards.forEach(function (c) { c.style.opacity = ''; });
  }

  function startIntro() {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !parts.faceG) return;
    intro = 0; act = null; glitch = 0;
    SPIRAL.forEach(function (q) { q.h = Math.random() * 0.3; });
    api.gesture && setTimeout(function () { if (mounted) api.gesture('greet'); }, INTRO_SEC * 1000 + 100);
    drawIntroStart();
  }
  // Birinçi kadrdan oldin ham yaşirin bölsin (miltillab körinmasin)
  function drawIntroStart() {
    const mask = 'linear-gradient(to bottom, transparent 99%, #000 100%)';
    glow.style.webkitMaskImage = mask; glow.style.maskImage = mask;
    parts.faceG.style.opacity = '0'; parts.clock.style.opacity = '0';
  }

  function run() { if (!raf && !paused && mounted) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  // ---------- Tashqi API ----------
  const api = {
    /** Gologrammani parent içiga (boşiga) qöyadi */
    mount: function (parent, before) {
      if (!root) { build(); if (window.ResizeObserver) new ResizeObserver(fit).observe(root); window.addEventListener('resize', fit); }
      if (root.parentNode !== parent) parent.insertBefore(root, before || parent.firstChild);
      const fresh = !mounted;
      mounted = true; fit();
      if (fresh) { lastGesture = -10; startIntro(); }
      run();
      return root;
    },
    unmount: function () { mounted = false; stop(); },
    pause: function (p) { paused = !!p; if (paused) stop(); else run(); },
    /** Suhbat holati: idle, recording, thinking, speaking, connecting, off, muted */
    state: function (s) {
      talking = s === 'speaking';
      baseEmo = s === 'recording' ? 'listen' : s === 'thinking' || s === 'connecting' ? 'think' : 'calm';
      if (s === 'thinking' && !act && Math.random() < 0.5) api.gesture('think');
    },
    /** AnalyserNode qaytaradigan funksiya (Solih ovozi) */
    level: function (fn) { levelFn = fn; },
    /** Imo-işora: point, think, nod, shake, agree, happy, doubt, greet, shrug */
    gesture: function (k) {
      if (!ACTS[k] || T - lastGesture < 2.5) return;
      lastGesture = T; act = k; actT = 0; glitch = 0.2;
    },
    /** His-tuyğu (bir neçta soniya) */
    mood: function (k, sec) { if (EMO[k]) { moodEmo = k; moodUntil = T + (sec || 6); } },
    /** Solihning gapi (matn böläklari): his-tuyğu va imo-işorani tanlaydi */
    say: function (text) {
      const s = String(text || '');
      for (let i = 0; i < MOODS.length; i++) if (MOODS[i][1].test(s)) { api.mood(MOODS[i][0], 6); break; }
      for (let i = 0; i < GESTURES.length; i++) if (GESTURES[i][1].test(s)) { api.gesture(GESTURES[i][0]); break; }
    },
    /** Sinov uçun: paydo bölisni p (0..1) holatida körsatiş */
    introAt: function (p) { if (parts.faceG) { intro = p; drawIntro(parts.ctx, p); } },
    /** Kartalar: [{ start: '15:00', title: 'Creatine', done: false }] (3 tagaça) */
    cards: function (list) {
      if (!root) build();
      parts.cards.forEach(function (c, i) {
        const it = (list || [])[i];
        c.classList.toggle('off', !it);
        if (!it) return;
        c.querySelector('b').textContent = it.start || '';
        c.querySelector('span').textContent = it.title || '';
        c.classList.toggle('done', !!it.done);
      });
    }
  };
  // Sahifa yaşirin bölsa animatsiya töxtaydi
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else run(); });
  window.SolihHolo = api;
})();
