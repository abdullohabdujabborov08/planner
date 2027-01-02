// Solih gologrammasi — jonli suhbat ekranidagi personaj (öğridan köriniş, 2026-12-07).
// 2026-12-07 tuzatiş: avvalgi versiya 1024×1536 ölçamli bir neçta DOM qatlam (mix-blend-mode, filter, mask)
// işlatardi — iPhone'da xotira yetmay Safari sahifani yopdi. Endi hammasi BITTA canvas'da, ekran ölçamida
// çiziladi (devicePixelRatio ≤ 2): blend/filter qatlamlari yöq, xotira ~5–10 MB.
// Oğiz Solihning haqiqiy ovoziga qarab oçiladi (AnalyserNode). His-tuyğu va imo-işora Solihning gapidan
// va suhbat holatidan avtomatik tanlanadi. Paydo bölis: disk → nur ustuni → tana pastdan yuqoriga → yuz.
// Foydalaniş (suhbat.js): SolihHolo.mount(el, before), .unmount(), .state(s), .level(fn), .say(matn), .gesture(nom), .cards(röyxat),
// .table(jadval|null) — reja söralganda gologramma jadval, .tableHi('15:00') — aytilgan qatorni yoritiş
(function () {
  const BG = '#001936';
  const CROP = { x: 300, y: 55, w: 424, h: 560 };                       // körinadigan qism: portret (bosh + yelka), Abdulloh B1, 2026-12-08
  const HEAD = { x: 400, y: 95, w: 225, h: 280, ox: 112, oy: 260 };     // pivot — böyin
  const PAD = { cx: 512, cy: 1385 };
  const ANCHOR_Y = CROP.y + CROP.h;                                     // kiçrayiş / surilişda tayanç — kadrning pastki markazi                                    // proyektor diski
  const MAX_DPR = 2;
  const f1 = (n) => n.toFixed(1);

  // ---------- Uslub (faqat yengil HTML: sahna, soat, kartalar) ----------
  const CSS = [
    '.holo-stage{position:relative;width:100%;height:clamp(250px,50vh,560px);overflow:hidden;flex:none}',
    '.holo-stage canvas.hcv{position:absolute;left:0;top:0;width:100%;height:100%;display:block}',
    '.holo-stage .hcards{position:absolute;right:10px;top:34%;width:clamp(96px,27%,150px);display:flex;flex-direction:column;gap:9px}',
    '.holo-stage .card{white-space:nowrap;display:flex;align-items:center;gap:7px;padding:6px 8px;border-radius:10px;border:1.5px solid #7BBDE8;background:rgba(6,45,88,.9);box-shadow:0 0 10px rgba(123,189,232,.45);color:#BDD8E9;font:500 13px/1.2 Inter,system-ui,sans-serif;transition:opacity .4s,box-shadow .3s;overflow:hidden}',
    '.holo-stage .card:nth-child(2){margin-left:12px}',
    '.holo-stage .card i{width:9px;height:9px;border-radius:50%;background:#BDD8E9;flex:none}',
    '.holo-stage .card.done i{background:transparent;border:1.5px solid #BDD8E9}',
    '.holo-stage .card div{min-width:0}',
    '.holo-stage .card b{display:block;font-weight:700;font-size:13px;color:#7BBDE8}',
    '.holo-stage .card span{display:block;overflow:hidden;text-overflow:ellipsis}',
    '.holo-stage .card.hi{box-shadow:0 0 18px rgba(123,189,232,.9)}',
    '.holo-stage .card.off{opacity:0}',
    // Kunning asosiy işi (Top-1): birinçi karta, yorqinroq va «Asosiy» belgisi bilan
    '.holo-stage .card.top{border-color:#fff;box-shadow:0 0 16px rgba(189,216,233,.85);background:rgba(10,65,116,.95)}',
    '.holo-stage .card.top{position:relative;overflow:visible;margin-top:8px}',
    '.holo-stage .card.top::before{content:"Asosiy";position:absolute;right:8px;top:-11px;padding:0 6px;border-radius:6px;background:#BDD8E9;color:#001D39;font:700 13px/18px Inter,system-ui,sans-serif}',
    '.holo-stage .card.top i{background:#fff;box-shadow:0 0 8px #fff}',
    // Ob-havo belgisi — soat ostida (ma'lumot bölmasa yaşirin)
    '.holo-stage .hwx{position:absolute;left:10px;top:calc(38% + clamp(48px,15%,70px));display:flex;align-items:center;gap:5px;padding:4px 8px;border-radius:9px;border:1px solid rgba(123,189,232,.6);background:rgba(6,45,88,.85);color:#BDD8E9;font:600 13px/1.2 Inter,system-ui,sans-serif;max-width:30%;transition:opacity .4s}',
    '.holo-stage .hwx.off{opacity:0}',
    '.holo-stage .hwx.rain{border-color:#7BBDE8;box-shadow:0 0 10px rgba(123,189,232,.6)}',
    '.holo-stage .hwx svg{flex:none;width:16px;height:16px}',
    '.holo-stage .hwx span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.holo-stage.tbl-on .hwx{opacity:0}',
    '.holo-stage .hclock{position:absolute;left:14px;top:38%;width:clamp(44px,14%,64px);transition:opacity .4s}',
    // Gologramma jadvali (reja söralganda Solihning yonida paydo böladi)
    '.holo-stage .htable{position:absolute;right:6px;top:3%;width:57%;max-height:90%;display:flex;flex-direction:column;border-radius:12px;border:1.5px solid rgba(123,189,232,.9);background:linear-gradient(180deg,rgba(10,65,116,.92),rgba(0,29,57,.88));box-shadow:0 0 18px rgba(123,189,232,.45),inset 0 0 22px rgba(123,189,232,.18);color:#BDD8E9;font:500 13px/1.25 Inter,system-ui,sans-serif;transform-origin:0% 85%;transform:scale(.15,.05);opacity:0;transition:transform .55s cubic-bezier(.2,.9,.3,1.15),opacity .35s;pointer-events:none;overflow:hidden}',
    '.holo-stage .htable::after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(180deg,rgba(189,216,233,.06) 0 1px,transparent 1px 4px);animation:hscan 3.5s linear infinite}',
    '@keyframes hscan{from{background-position:0 0}to{background-position:0 40px}}',
    '.holo-stage.tbl-on .htable{transform:none;opacity:1;pointer-events:auto}',
    '.holo-stage.tbl-on .hcards,.holo-stage.tbl-on .hclock{opacity:0!important;transition:opacity .3s}',
    '.holo-stage .htable header{padding:8px 10px 6px;border-bottom:1px solid rgba(123,189,232,.35);display:flex;align-items:baseline;gap:6px}',
    '.holo-stage .htable header b{font-weight:700;color:#fff;font-size:14px;white-space:nowrap}',
    '.holo-stage .htable header span{color:#7BBDE8;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.holo-stage .htable .tb{overflow-y:auto;-webkit-overflow-scrolling:touch;padding:2px 0 6px}',
    '.holo-stage .htable .tr{display:flex;gap:8px;align-items:center;padding:5px 10px;border-bottom:1px solid rgba(123,189,232,.12);opacity:0;transform:translateX(14px);transition:opacity .3s,transform .3s,background .3s,box-shadow .3s}',
    '.holo-stage.tbl-on .htable .tr{opacity:1;transform:none}',
    '.holo-stage .htable .tr time{flex:none;width:44px;font-weight:700;color:#7BBDE8;font-variant-numeric:tabular-nums}',
    '.holo-stage .htable.week .tr time{width:52px}',
    '.holo-stage .htable .tr span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.holo-stage .htable .tr em{flex:none;font-style:normal;color:#7BBDE8;font-size:13px}',
    '.holo-stage .htable .tr.block{opacity:.62}',
    '.holo-stage.tbl-on .htable .tr.block{opacity:.62}',
    '.holo-stage .htable .tr.block span{font-style:italic}',
    '.holo-stage .htable .tr.done span{text-decoration:line-through;color:#7BBDE8}',
    '.holo-stage .htable .tr.now{background:rgba(123,189,232,.16)}',
    '.holo-stage .htable .tr.hi{background:rgba(189,216,233,.28);box-shadow:inset 3px 0 0 #fff}',
    '.holo-stage .htable .empty{padding:14px 10px;color:#7BBDE8}',
    // Haftalik suhbat paneli: raqamlar, kategoriya çiziqlari, kelasi hafta maqsadlari
    '.holo-stage .htable .wsum{display:flex;gap:6px;padding:8px 10px}',
    '.holo-stage .htable .wsum div{flex:1;text-align:center;border:1px solid rgba(123,189,232,.35);border-radius:9px;padding:4px 2px}',
    '.holo-stage .htable .wsum b{display:block;font-size:18px;color:#fff}',
    '.holo-stage .htable .wcat{display:flex;align-items:center;gap:6px;padding:3px 10px}',
    '.holo-stage .htable .wcat span{width:58px;flex:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.holo-stage .htable .wcat i{flex:1;height:7px;border-radius:4px;background:rgba(123,189,232,.18);overflow:hidden}',
    '.holo-stage .htable .wcat i::after{content:"";display:block;height:100%;width:var(--w);background:linear-gradient(90deg,#4E8EA2,#BDD8E9);transition:width .8s}',
    '.holo-stage .htable .wcat em{flex:none;font-style:normal;color:#7BBDE8}',
    '.holo-stage .htable .wh{padding:8px 10px 2px;color:#7BBDE8;font-weight:700}',
    '.holo-stage .htable .wg{margin:4px 10px;padding:5px 8px;border-radius:9px;border:1.5px dashed rgba(123,189,232,.45);color:#7BBDE8;transition:all .4s}',
    '.holo-stage .htable .wg.set{border-style:solid;border-color:#BDD8E9;color:#fff;background:rgba(123,189,232,.14)}',
    '.holo-stage .htable .wg.new{box-shadow:0 0 16px rgba(189,216,233,.8)}',
    // Amal kartoçkasi: Solih vazifa qöşsa / köçirsa / belgilasa — boşi ustida qisqa paydo böladi
    '.holo-stage .hact{position:absolute;left:50%;top:74%;max-width:78%;display:flex;align-items:center;gap:8px;padding:7px 12px;border-radius:12px;border:1.5px solid #BDD8E9;background:rgba(10,65,116,.6);box-shadow:0 0 20px rgba(123,189,232,.65);color:#fff;font:500 13px/1.25 Inter,system-ui,sans-serif;transform:translate(-50%,16px) scale(.85);opacity:0;transition:transform .45s cubic-bezier(.2,.9,.3,1.2),opacity .35s;pointer-events:none;z-index:3}',
    '.holo-stage .hact.on{transform:translate(-50%,0) scale(1);opacity:1}',
    '.holo-stage .hact i{flex:none;width:22px;height:22px;border-radius:50%;background:#7BBDE8;position:relative}',
    '.holo-stage .hact i::after{content:"";position:absolute;left:7px;top:4px;width:6px;height:10px;border:solid #001D39;border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}',
    '.holo-stage .hact.bad i{background:#4E8EA2}',
    '.holo-stage .hact.bad i::after{left:10px;top:4px;width:0;height:12px;border-width:0 2.5px 0 0;transform:none}',
    '.holo-stage .hact div{min-width:0}',
    '.holo-stage .hact b{display:block;font-weight:700;color:#BDD8E9}',
    '.holo-stage .hact span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.holo-stage.night .hcards,.holo-stage.night .hact.on,.holo-stage.night .hclock,.holo-stage.night .hwx:not(.off),.holo-stage.night .htable{opacity:.78}',
    '.talk.has-holo{background:' + BG + '}',
    '.talk.has-holo .talk-orb-wrap{padding:4px 0 6px;gap:8px}',
    '.talk.has-holo .talk-orb{width:84px;height:84px}',
    '.talk.has-holo .talk-orb::after{inset:-8px}',
    '.talk.has-holo .talk-orb .i{width:30px;height:30px}',
    '.talk.has-holo .talk-log{min-height:0}'
  ].join('\n');

  // ---------- Mimika (öğridan) — bosh qatlami koordinatalarida ----------
  const FACE = { ox: 112, oy: 133, R: 80, eyeU: 31.5, mouthV: 64 };
  const S = FACE.R / 52;
  const EMO = {
    calm: { rx: 5, t: 10, b: 10, ang: 0, w: 11, c: 4, c2: 1, glow: 1 },
    listen: { rx: 5.6, t: 12, b: 12, ang: -2, w: 8, c: 2.4, c2: 0.6, glow: 1.05 },
    happy: { rx: 6.2, t: 11, b: -4, ang: 0, w: 14, c: 14, c2: 6.4, glow: 1.2 },
    think: { rx: 5.5, t: 4.5, b: 4, ang: 0, w: 7, c: 1, c2: -1, glow: 0.95 },
    worry: { rx: 4.6, t: 9, b: 9, ang: 14, w: 10, c: -5, c2: -7.5, glow: 0.8 },
    surprise: { rx: 7, t: 15, b: 15, ang: 0, w: 5, c: 7, c2: -7, glow: 1.25 },
    serious: { rx: 6, t: 6, b: 8, ang: -10, w: 11, c: 0.8, c2: -0.8, glow: 0.95 }
  };
  const FK = ['rx', 't', 'b', 'ang', 'w', 'c', 'c2', 'glow'];
  /** Yuz şakli (4 nuqta, ikki kvadratik egri) — canvas'ga çiziladi */
  function quad(cx, p) {
    cx.moveTo(FACE.ox + p[0][0], FACE.oy + p[0][1]);
    cx.quadraticCurveTo(FACE.ox + p[1][0], FACE.oy + p[1][1], FACE.ox + p[2][0], FACE.oy + p[2][1]);
    cx.quadraticCurveTo(FACE.ox + p[3][0], FACE.oy + p[3][1], FACE.ox + p[0][0], FACE.oy + p[0][1]);
    cx.closePath();
  }
  function eye(cx, cu, cv, rx, t, b, a) {
    const s = Math.sin(a), c = Math.cos(a);
    quad(cx, [[-rx, 0], [0, -t], [rx, 0], [0, b]].map(function (q) { return [cu + q[0] * c - q[1] * s, cv + q[0] * s + q[1] * c]; }));
  }
  function mouth(cx, cu, cv, w, c, c2) { const top = Math.min(c, c2), bot = Math.max(c, c2); quad(cx, [[cu - w, cv], [cu, cv + bot], [cu + w, cv], [cu, cv + top]]); }

  // ---------- Imo-işoralar ----------
  const env = function (t) { return Math.sin(Math.PI * Math.min(1, Math.max(0, t))); };
  const ACTS = {
    // Solihda qöl yöq (Abdulloh, 2026-12-07): hamma işora bosh, qaraş (lk — yonga, lv — yuqori/past) va mimika bilan
    present: { dur: 2.8, emo: 'happy', f: function (t) { const e = env(t), n = Math.sin(t * Math.PI * 4) * e; return { head: { lk: 0.85 * e, r: 5 * e, x: 3 * e, y: 4 * Math.max(0, n) }, body: { y: -3 * e } }; } },
    point: { dur: 2.2, emo: 'happy', f: function (t) { const e = env(t), n = Math.sin(t * Math.PI * 4) * e; return { head: { lk: 0.65 * e, lv: 0.25 * e, r: 3 * e, y: 6 * Math.max(0, n) }, cards: e }; } },
    think: { dur: 3, emo: 'think', f: function (t) { const e = env(t); return { head: { r: -7 * e, y: -3 * e, lk: -0.55 * e, lv: -0.8 * e } }; } },
    nod: { dur: 1.6, f: function (t) { const n = Math.sin(t * Math.PI * 6) * env(t); return { head: { y: 9 * Math.max(0, n), sy: 1 - 0.035 * Math.max(0, n), lv: 0.4 * Math.max(0, n) } }; } },
    shake: { dur: 1.6, f: function (t) { const n = Math.sin(t * Math.PI * 6) * env(t); return { head: { x: 7 * n, lk: 0.7 * n, r: 1.5 * n } }; } },
    agree: { dur: 2, emo: 'happy', f: function (t) { const n = Math.sin(t * Math.PI * 4) * env(t); return { head: { y: 7 * Math.max(0, n), r: 3 * env(t), lk: 0.2 * env(t), lv: 0.3 * Math.max(0, n) } }; } },
    happy: { dur: 2.2, emo: 'happy', f: function (t) { const e = env(t); return { body: { y: -8 * Math.abs(Math.sin(t * Math.PI * 3)) * e }, head: { r: 6 * Math.sin(t * Math.PI * 2) * e, lv: -0.2 * e } }; } },
    doubt: { dur: 2.4, emo: 'worry', f: function (t) { const n = Math.sin(t * Math.PI * 4) * env(t); return { head: { r: -6 * env(t) + 2 * n, x: 3 * n, lk: -0.45 * env(t), lv: 0.2 * env(t) } }; } },
    greet: { dur: 2.4, emo: 'happy', f: function (t) { const e = env(t), n = Math.sin(t * Math.PI * 4) * e; return { head: { r: 7 * e, y: 6 * Math.max(0, n), lv: 0.3 * Math.max(0, n) }, body: { y: -3 * e } }; } },
    shrug: { dur: 1.8, emo: 'surprise', f: function (t) { const e = env(t); return { body: { y: -10 * e }, head: { y: 6 * e, r: -4 * e, lv: -0.3 * e } }; } }
  };
  // Solihning gapi har xil yozuvda kelişi mumkin (yangi lotin ş/ö/ğ, eski sh/o'/g', kirill) —
  // avval bitta şaklga keltiramiz (eski lotin: sh, ch, o', g'), keyin sözlarni qidiramiz.
  const CYR = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'x', 'ц': 's', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': "'", 'ы': 'i', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya', 'ў': "o'", 'қ': 'q', 'ғ': "g'", 'ҳ': 'h' };
  function norm(t) {
    return String(t || '').toLowerCase()
      .replace(/[а-яёўқғҳ]/g, function (ch) { return CYR[ch] != null ? CYR[ch] : ch; })
      .replace(/ş/g, 'sh').replace(/ç/g, 'ch').replace(/ö/g, "o'").replace(/ğ/g, "g'")
      .replace(/[‘’ʻʼ\u0060´]/g, "'");
  }
  const MOODS = [
    ['happy', /(zo'r|barakalla|ofarin|ajoyib|a'lo|xursand|tabrik|qoyil|zavq|yaxshi bo'l|juda yaxshi|mazza|super|zo'rsiz|malades|molodes)/],
    ['worry', /(afsus|kechik|xavotir|qiyin|muammo|uzr|kechirasiz|charcha|kasal|o'tib ketdi|unutib|bo'lmadi|xato)/],
    ['surprise', /(voy|vau|rostdanmi|nahotki|hayron|qiziq-a|ana xolos|qarang-a|ie,|iye)/],
    ['serious', /(muhim|diqqat|unutmang|shart|albatta qiling|e'tibor|esingizdan chiqmasin|esda tuting)/],
    ['think', /(menimcha|o'ylab|o'ylay|balki|ehtimol|keling,? ko'r|ko'rib chiq|bir soniya|hmm|tekshirib)/]
  ];
  const GESTURES = [
    ['nod', /^\s*(ha\b|albatta|xo'p|xop\b|to'g'ri|mayli|bo'ldi|bo'pti|tushundim|qabul qildim|bajarildi|tayyor)/],
    ['shake', /^\s*(yo'q|afsus|bo'lmaydi|unday emas)/],
    ['greet', /(assalomu|salom|xayrli (tong|kun|kech)|xush kelibsiz|ko'rishguncha|xayr\b)/],
    ['shrug', /(bilmadim|aniq emas|bilmayman)/],
    ['point', /(\b\d{1,2}[:.]\d{2}\b|bugungi reja|rejangiz|vazifa)/]
  ];

  // ---------- Holat ----------
  let root = null, cv = null, ctx = null, raf = 0, paused = false, mounted = false;
  let img = {}, imgReady = 0, dot = null, cards = [], clock = null, hh = null, mh = null;
  let view = { k: 1, tx: 0, ty: 0, dpr: 1 };
  let act = null, actT = 0, baseEmo = 'calm', moodEmo = null, moodUntil = 0;
  let talking = false, levelFn = null, amp = 0, blink = 1, blinkT = -1, nextBlink = 1.5;
  let lastGesture = 0, T = 0, last = 0, lastDraw = 0;
  let minFrame = 16, slowAvg = 16, lite = false;
  const INTRO_SEC = 3.2;
  let intro = -1;
  let wx = null, wxDrops = null;
  // Kun vaqti (Toşkent): morning 06–12 — yorqinroq va iliqroq kök; day — odatdagidek; night 22–06 — xira, köz qamaşmasin
  let tod = 'day', todForce = null, todK = 1, todAt = 0;
  let dayMood = 'neutral'; // kun holati: tense — limit oşgan yoki vazifa qolib ketgan, proud — hammasi bajarilgan
  let look = 0, lookV = 0, fadeG = null, fadeH = 0;
  let userLvl = 0, think = 0, scanY = 0, idleLook = 0, idleUntil = 0, nextIdle = 6, actEl = null, actTimer = 0;
  let tbl = null, tblBody = null, tblOn = false, shift = 0, hiTimer = 0;
  const fp = Object.assign({}, EMO.calm);
  const orbs = [{ cx: 512, cy: 165, rx: 212, ry: 36, n: 4, sp: 0.35 }, { cx: 512, cy: 230, rx: 202, ry: 40, n: 3, sp: -0.5 }];
  let P = [];
  const SPIRAL = [];
  for (let i = 0; i < 70; i++) SPIRAL.push({ a: Math.random() * Math.PI * 2, h: Math.random(), sp: 2 + Math.random() * 3, v: 0.25 + Math.random() * 0.5, s: 1.5 + Math.random() * 3 });

  function mk(tag, attrs, parent, svg) {
    const e = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(e);
    return e;
  }

  /** Toşkent soati böyiça kun qismi (har daqiqada qayta hisoblanadi) */
  function todNow() {
    if (todForce) return todForce;
    const h = new Date(Date.now() + 5 * 3600000).getUTCHours();
    return h >= 6 && h < 12 ? 'morning' : (h >= 22 || h < 6) ? 'night' : 'day';
  }
  function todUpdate() {
    tod = todNow(); todK = tod === 'night' ? 0.6 : 1; todAt = T;
    if (root) { root.classList.toggle('night', tod === 'night'); root.classList.toggle('morning', tod === 'morning'); }
  }

  /** Böş turgandagi yuz: kun holatiga qarab */
  function idleEmo() { return dayMood === 'tense' ? 'serious' : dayMood === 'proud' ? 'happy' : 'calm'; }

  /** Rasmlar — bir marta; ilova oçilgaç böş vaqtda oldindan yuklanadi, şunda suhbat oçilişi kutmaydi */
  function loadImgs() {
    if (img.base) return;
    ['base', 'head'].forEach(function (k) {
      const im = new Image();
      im.onload = function () { imgReady++; };
      im.src = 'holo/' + k + '.jpg?v=29'; // ?v — yangi rasm eski keşdan olinmasin
      img[k] = im;
    });
  }

  function build() {
    if (!document.getElementById('holoCss')) { const st = mk('style', { id: 'holoCss' }, document.head); st.textContent = CSS; }
    root = mk('div', { class: 'holo-stage', 'aria-hidden': 'true' });
    cv = mk('canvas', { class: 'hcv' }, root);
    ctx = cv.getContext('2d');
    loadImgs();
    // Halo nuqtasi — bir marta tayyorlanadigan kiçik rasm
    dot = document.createElement('canvas'); dot.width = dot.height = 48;
    const d = dot.getContext('2d'), g = d.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#BDD8E9'); g.addColorStop(1, 'rgba(123,189,232,0)');
    d.fillStyle = g; d.fillRect(0, 0, 48, 48);
    // Soat (kiçik SVG) va kartalar (HTML)
    clock = mk('svg', { class: 'hclock', viewBox: '-4 -4 208 208' }, root, true);
    mk('circle', { cx: 100, cy: 100, r: 72, fill: 'rgba(10,65,116,.25)', stroke: '#BDD8E9', 'stroke-width': 7 }, clock, true);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, r1 = i % 3 ? 60 : 54;
      mk('line', { x1: 100 + Math.sin(a) * r1, y1: 100 - Math.cos(a) * r1, x2: 100 + Math.sin(a) * 66, y2: 100 - Math.cos(a) * 66, stroke: '#BDD8E9', 'stroke-width': i % 3 ? 2 : 5, 'stroke-linecap': 'round' }, clock, true);
    }
    hh = mk('line', { x1: 100, y1: 100, x2: 100, y2: 60, stroke: '#ffffff', 'stroke-width': 7, 'stroke-linecap': 'round' }, clock, true);
    mh = mk('line', { x1: 100, y1: 100, x2: 100, y2: 44, stroke: '#ffffff', 'stroke-width': 5, 'stroke-linecap': 'round' }, clock, true);
    mk('circle', { cx: 100, cy: 100, r: 7, fill: '#ffffff' }, clock, true);
    // Ob-havo: kiçik bulut belgisi + harorat
    wx = mk('div', { class: 'hwx off' }, root);
    const ws = mk('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: '#BDD8E9', 'stroke-width': 2, 'stroke-linecap': 'round' }, wx, true);
    mk('path', { d: 'M7 17h10a4 4 0 0 0 0-8 6 6 0 0 0-11.3 1.5A3.3 3.3 0 0 0 7 17z' }, ws, true);
    wxDrops = mk('path', { d: 'M9 20l-1 2M13 20l-1 2M17 20l-1 2' }, ws, true);
    mk('span', {}, wx);
    const hc = mk('div', { class: 'hcards' }, root);
    cards = [0, 1, 2].map(function () {
      const c = mk('div', { class: 'card off' }, hc);
      mk('i', {}, c); const dv = mk('div', {}, c); mk('b', {}, dv); mk('span', {}, dv);
      return c;
    });
    actEl = mk('div', { class: 'hact' }, root); mk('i', {}, actEl); const ad = mk('div', {}, actEl); mk('b', {}, ad); mk('span', {}, ad);
    tbl = mk('div', { class: 'htable' }, root);
    mk('header', {}, tbl); tblBody = mk('div', { class: 'tb' }, tbl);
    tbl.addEventListener('click', function () { api.table(null); });
    P = [];
    for (let i = 0; i < 120; i++) {
      const x0 = 345 + Math.random() * 335;
      P.push({ x: 512 + (x0 - 512) * (0.55 + Math.random() * 0.45), y: 830 + Math.random() * 480, v: 90 + Math.random() * 160, l: 14 + Math.random() * 46, a: 0.25 + Math.random() * 0.75, w: Math.random() < 0.2 ? 3 : 2 });
    }
  }

  /** Canvas ölçami ekranga mos (dpr ≤ 2) */
  function fit() {
    if (!root || !mounted) return;
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const k = Math.min(W / CROP.w, H / CROP.h);
    view = { k: k, tx: (W - CROP.w * k) / 2 - CROP.x * k, ty: (H - CROP.h * k) / 2 - CROP.y * k, dpr: dpr };
  }

  const buf = new Uint8Array(512);
  function readLevel() {
    if (!levelFn) return 0;
    try {
      const an = levelFn();
      if (!an) return 0;
      an.getByteTimeDomainData(buf);
      let s = 0;
      for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; }
      return Math.min(1, Math.max(0, (Math.sqrt(s / buf.length) - 0.01) * 7));
    } catch (e) { return 0; }
  }

  const sm = function (a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - lastDraw < minFrame) return;
    // Kadrlar sekinlaşsa (telefon band yoki qiziyapti) — 30 fps va kamroq zarra
    if (lastDraw) { slowAvg = slowAvg * 0.95 + (now - lastDraw) * 0.05; if (!lite && slowAvg > 28 && T > 4) { lite = true; minFrame = 33; P = P.slice(0, 60); } }
    lastDraw = now;
    const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now; T += dt;
    if (intro >= 0) { intro += dt / INTRO_SEC; if (intro >= 1) { intro = -1; endIntro(); } }
    draw(dt);
  }

  /** Bitta kadr */
  function draw(dt) {
    let m = {};
    if (act) { const A = ACTS[act]; actT += dt / A.dur; m = A.f(actT); if (actT >= 1) { act = null; m = {}; } }
    const A = act ? ACTS[act] : null;
    if (moodEmo && T > moodUntil) moodEmo = null;
    const emo = (A && A.emo) || moodEmo || baseEmo;
    const target = talking ? readLevel() : 0;
    amp += (target - amp) * (1 - Math.pow(target > amp ? 0.0005 : 0.01, dt));
    const body = m.body || {}, hm = m.head || {};
    shift += ((tblOn ? 1 : 0) - shift) * (1 - Math.pow(0.02, dt));
    if (shift > 0.01) hm.r = (hm.r || 0) + 2.5 * shift;
    // Qaraş yönalişi silliq özgaradi: jadval oçiq bölsa — unga qaraydi, gapirganda biroz u yoq-bu yoqqa
    // Böş turganda vaqti-vaqti bilan soat yoki kartalar tomonga qarab qöyadi (tirik körinişi uçun)
    const quiet = !talking && baseEmo === 'calm' && !act && !tblOn && intro < 0;
    if (quiet && T > nextIdle) { idleLook = Math.random() < 0.5 ? -0.4 : 0.4; idleUntil = T + 1.3; nextIdle = T + 7 + Math.random() * 6; }
    if (!quiet || T > idleUntil) idleLook = 0;
    // Tinglaş: Abdulloh gapirayotganda boşini biroz egib, ovoziga qarab "eşitadi"
    const listening = baseEmo === 'listen';
    userLvl *= Math.pow(0.02, dt);
    if (listening) { hm.r = (hm.r || 0) - 3; hm.y = (hm.y || 0) + 2 + 3 * userLvl; }
    think += ((baseEmo === 'think' ? 1 : 0) - think) * (1 - Math.pow(0.05, dt));
    if (dayMood === 'tense' && !act) { hm.r = (hm.r || 0) - 2; hm.lv = (hm.lv || 0) + 0.18; }
    if (dayMood === 'proud' && !act) { hm.r = (hm.r || 0) + 1.5 * Math.sin(T * 0.8); hm.lv = (hm.lv || 0) - 0.12; }
    const lkT = (hm.lk || 0) + 0.45 * shift + idleLook + (talking ? 0.12 * Math.sin(T * 0.9) : 0), lvT = (hm.lv || 0) - 0.35 * think;
    const kl = 1 - Math.pow(0.004, dt);
    look += (lkT - look) * kl; lookV += (lvT - lookV) * kl;
    const by = 3 * Math.sin(T * 1.6) + (body.y || 0);
    const th = talking ? { r: 1.6 * Math.sin(T * 5.3) * amp, y: 2.5 * amp } : { r: 0, y: 0 };
    const tg = EMO[emo], kk = 1 - Math.pow(0.003, dt);
    FK.forEach(function (key) { fp[key] += (tg[key] - fp[key]) * kk; });
    if (blinkT < 0 && T > nextBlink) blinkT = 0;
    if (blinkT >= 0) {
      blinkT += dt; const b = blinkT / 0.15;
      blink = b < 0.5 ? 1 - b * 1.85 : b < 1 ? 0.075 + (b - 0.5) * 1.85 : 1;
      if (b >= 1) { blink = 1; blinkT = -1; nextBlink = T + 2.5 + Math.random() * 3.5; }
    }
    cards.forEach(function (c, i) {
      c.style.transform = 'translateY(' + f1(Math.sin(T * 1.3 + i * 1.7) * 3) + 'px)';
      c.classList.toggle('hi', !!m.cards && m.cards > 0.3);
    });
    const d = new Date();
    hh.setAttribute('transform', 'rotate(' + ((d.getHours() % 12) * 30 + d.getMinutes() * 0.5) + ' 100 100)');
    mh.setAttribute('transform', 'rotate(' + (d.getMinutes() * 6) + ' 100 100)');

    // Paydo bölis parametrlari
    const p = intro >= 0 ? intro : 1;
    const rise = sm(0.15, 0.85, p), late = sm(0.8, 1, p);
    const edge = (CROP.y + CROP.h + 60) - rise * (CROP.h + 80), sx = 0.45 + 0.55 * sm(0.1, 0.9, p);
    if (intro >= 0) {
      clock.style.opacity = late.toFixed(2);
      cards.forEach(function (c, i) { c.style.opacity = c.classList.contains('off') ? '' : sm(0.82 + i * 0.05, 0.95 + i * 0.05, p).toFixed(2); });
    }

    // ---- Canvas ----
    const c = ctx, v = view, W = cv.width, H = cv.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, W, H);
    c.fillStyle = BG; c.fillRect(0, 0, W, H);
    if (imgReady < 2) return;
    if (shift > 0.001) {
      // Jadval oçiq: Solih chaproqqa surilib, biroz kiçrayadi (disk markazi atrofida)
      const ks = v.k * (1 - 0.4 * shift), px = v.tx + PAD.cx * v.k, py = v.ty + ANCHOR_Y * v.k;
      c.setTransform(ks, 0, 0, ks, px - PAD.cx * ks - shift * W * 0.22, py - ANCHOR_Y * ks - shift * H * 0.1); // Solih çap yarimda to'liq qoladi (x ≥ 0)
    } else c.setTransform(v.k, 0, 0, v.k, v.tx, v.ty);
    if (sx !== 1) { c.translate(PAD.cx, ANCHOR_Y); c.scale(sx, 0.9 + 0.1 * sx); c.translate(-PAD.cx, -ANCHOR_Y); }
    if (T - todAt > 60 || todAt === 0) todUpdate();
    const bright = Math.min(1, fp.glow) * (Math.random() < 0.012 ? 0.8 : 1) * todK;
    // Rasmlar qora fonli nur qatlamlari — «lighter» (qöşiş) bilan çiziladi, qora joylar körinmaydi
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = bright;
    c.drawImage(img.base, 0, by);
    // Ertalab: tana yana bir marta yengil ustma-ust çiziladi — yorqinroq
    if (tod === 'morning' && !lite) { c.globalAlpha = 0.22; c.drawImage(img.base, 0, by); c.globalAlpha = bright; }
    // Nur oqimi
    c.lineCap = 'round';
    for (let i = 0; i < P.length; i++) {
      const q = P[i];
      q.y += q.v * dt * (1 + amp * 0.8); if (q.y > 1345) q.y = 830 + Math.random() * 40;
      const f = Math.min(1, (q.y - 830) / 80) * Math.min(1, (1350 - q.y) / 70);
      c.strokeStyle = (tod === 'morning' ? 'rgba(175,228,255,' : 'rgba(150,215,255,') + (q.a * f * 0.7 * todK).toFixed(3) + ')'; c.lineWidth = q.w;
      c.beginPath(); c.moveTo(q.x, q.y + by - q.l); c.lineTo(q.x, q.y + by); c.stroke();
    }
    // Disk halqasi
    c.strokeStyle = 'rgba(200,240,255,' + ((0.25 + 0.2 * Math.sin(T * 2.2) + amp * 0.25) * todK).toFixed(2) + ')';
    c.lineWidth = 5; c.beginPath(); c.ellipse(PAD.cx, PAD.cy, 205, 34, 0, 0, Math.PI * 2); c.stroke();
    // Bosh + yuz
    c.save();
    c.translate(HEAD.x + HEAD.ox + (hm.x || 0) + 8 * look, HEAD.y + HEAD.oy + by + (hm.y || 0) + th.y);
    c.rotate((1.2 * Math.sin(T * 0.7) + (hm.r || 0) + th.r) * Math.PI / 180);
    c.scale((hm.sx || 1) * (1 - 0.06 * Math.abs(look)), hm.sy || 1);
    c.translate(-HEAD.ox, -HEAD.oy);
    c.drawImage(img.head, 0, 0);
    if (tod === 'morning' && !lite) { c.globalAlpha = 0.22; c.drawImage(img.head, 0, 0); }
    c.globalAlpha = (intro >= 0 ? late : 1) * (tod === 'night' ? 0.8 : 1);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#F2FAFF';
    if (!lite) { c.shadowColor = tod === 'morning' ? '#A8DBF5' : '#7BBDE8'; c.shadowBlur = (tod === 'night' ? 6 : 12) * v.dpr; }
    const a = fp.ang * Math.PI / 180;
    c.beginPath();
    // Bosh yonga burilsa: közlar va oğiz şu tomonga siljiydi, uzoqdagi köz torayadi; yuqori/pastga qaraş — vertikal siljiş
    const du = 17 * look, dv = 9 * lookV, gap = FACE.eyeU * (1 - 0.22 * Math.abs(look));
    const fL = 1 - 0.35 * Math.max(0, look), fR = 1 - 0.35 * Math.max(0, -look);
    eye(c, -gap + du, dv, fp.rx * S * fL, fp.t * S * blink, fp.b * S * blink, -a);
    eye(c, gap + du, dv, fp.rx * S * fR, fp.t * S * blink, fp.b * S * blink, a);
    mouth(c, du * 0.85, FACE.mouthV + dv * 0.7, (fp.w - amp * 2) * S * (1 - 0.15 * Math.abs(look)), (fp.c + amp * 7) * S, (fp.c2 - amp * 8) * S);
    c.fill();
    c.shadowBlur = 0;
    c.restore();
    // Halo nuqtalari
    c.globalCompositeOperation = 'lighter';
    // Öylayotganda halo tezroq aylanadi; tinglayotganda Abdullohning ovoziga qarab yonadi
    orbs.forEach(function (o) {
      o.ph = (o.ph || 0) + dt * o.sp * (1 + 2.2 * think + (listening ? 1.5 * userLvl : 0));
      for (let j = 0; j < o.n; j++) {
        const t = o.ph + j / o.n * Math.PI * 2, r = (j ? 14 : 22) * (1 + 0.5 * userLvl);
        c.globalAlpha = Math.min(1, (0.55 + 0.45 * Math.sin(t)) * bright + 0.4 * userLvl);
        c.drawImage(dot, o.cx + Math.cos(t) * o.rx - r, o.cy + by + Math.sin(t) * o.ry - r, r * 2, r * 2);
      }
    });
    // Öylaş: tana böylab pastdan yuqoriga skaner halqasi yuradi
    if (think > 0.02) {
      scanY = (scanY + dt * 260) % CROP.h;
      const ph = scanY / CROP.h, y = ANCHOR_Y - scanY, w = 150 + 60 * Math.sin(ph * Math.PI);
      c.globalAlpha = 0.55 * think * Math.sin(ph * Math.PI);
      c.strokeStyle = '#BDD8E9'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(PAD.cx, y + by, w, 16, 0, 0, Math.PI * 2); c.stroke();
    }
    c.globalAlpha = 1;
    if (intro >= 0) drawIntro(c, edge, sx, late);
    if (tod === 'morning' && !lite) {
      // Iliqroq kök: yorqin joylar biroz oçroq/iliqroq, qora fon deyarli özgarmaydi
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'soft-light'; c.fillStyle = 'rgba(255,238,205,.22)'; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'source-over';
    }
    // Fon — hammasining orqasida
    c.setTransform(1, 0, 0, 1, 0, 0);
    // Portret: tananing pastki qismi silliq xiralaşib yöqoladi (keskin kesilmaydi)
    c.globalCompositeOperation = 'destination-in';
    // (destination-in: töldirilmagan joy öçadi — şuning uçun butun canvas'ni töldiramiz)
    if (!fadeG || fadeH !== H) { fadeH = H; fadeG = c.createLinearGradient(0, 0, 0, H); fadeG.addColorStop(0, 'rgba(0,0,0,1)'); fadeG.addColorStop(0.68, 'rgba(0,0,0,1)'); fadeG.addColorStop(1, 'rgba(0,0,0,0)'); }
    c.fillStyle = fadeG; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'destination-over';
    c.fillStyle = BG; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  }

  /** Paydo bölis: şakllaniş çizigidan yuqorisi yaşirin, buralayotgan zarralar, yorqin halqa */
  function drawIntro(c, edge, sx, late) {
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, edge - 90, 0, edge + 10);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = g;
    c.fillRect(-2000, -2000, 5000, 6000);
    // Jin tutuni: diskdan çiziqqaça buralib köţariladigan zarralar
    c.globalCompositeOperation = 'lighter';
    const top = Math.max(edge, 120);
    SPIRAL.forEach(function (q) {
      q.h += q.v * 0.03; if (q.h > 1) q.h = 0;
      q.a += q.sp * 0.03;
      const y = ANCHOR_Y + 60 - q.h * (ANCHOR_Y + 60 - top), r = 30 + q.h * 230 * sx;
      c.fillStyle = 'rgba(190,235,255,' + (Math.sin(Math.PI * q.h) * (1 - late)).toFixed(3) + ')';
      c.beginPath(); c.arc(PAD.cx + Math.cos(q.a) * r, y + Math.sin(q.a) * r * 0.18, q.s, 0, Math.PI * 2); c.fill();
    });
    if (edge > 70 && edge < 1450) {
      c.strokeStyle = 'rgba(200,240,255,' + (0.8 * (1 - late)).toFixed(2) + ')';
      c.lineWidth = 6;
      c.beginPath(); c.ellipse(PAD.cx, edge, 280 * sx, 24, 0, 0, Math.PI * 2); c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
  }

  function endIntro() {
    clock.style.opacity = '';
    cards.forEach(function (c) { c.style.opacity = ''; });
  }

  function startIntro() {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    intro = 0; act = null;
    clock.style.opacity = '0';
    SPIRAL.forEach(function (q) { q.h = Math.random() * 0.3; });
    setTimeout(function () { if (mounted) api.gesture('greet'); }, INTRO_SEC * 1000 + 100);
  }

  function run() { if (!raf && !paused && mounted && !document.hidden) { last = 0; lastDraw = 0; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  // ---------- Tashqi API ----------
  const api = {
    mount: function (parent, before) {
      if (!root) { build(); if (window.ResizeObserver) new ResizeObserver(fit).observe(root); window.addEventListener('resize', fit); }
      todUpdate();
      if (root.parentNode !== parent) parent.insertBefore(root, before || parent.firstChild);
      const fresh = !mounted;
      mounted = true; fit();
      if (fresh) { lastGesture = -10; startIntro(); }
      run();
      return root;
    },
    /** Yopilganda: animatsiya töxtaydi va canvas xotirasi böşatiladi */
    unmount: function () { mounted = false; tblOn = false; shift = 0; look = 0; lookV = 0; if (root) root.classList.remove('tbl-on'); stop(); if (cv) { cv.width = 1; cv.height = 1; } },
    pause: function (p) { paused = !!p; if (paused) stop(); else run(); },
    state: function (s) {
      talking = s === 'speaking';
      baseEmo = s === 'recording' ? 'listen' : s === 'thinking' || s === 'connecting' ? 'think' : idleEmo();
      if (s === 'thinking' && !act && Math.random() < 0.5) api.gesture('think');
    },
    level: function (fn) { levelFn = fn; },
    /** Abdullohning mikrofon darajasi (0..1) — tinglayotganda halo va bosh unga javob beradi */
    micLevel: function (v) { userLvl = Math.max(userLvl, Math.min(1, +v || 0)); },
    /** Amal kartoçkasi: { title: 'Qöşildi', text: 'Dökonga boriş · 15:00', ok: true } */
    action: function (a) {
      if (!root || !a) return;
      actEl.querySelector('b').textContent = a.title || '';
      actEl.querySelector('span').textContent = a.text || '';
      actEl.classList.toggle('bad', a.ok === false);
      actEl.classList.remove('on'); void actEl.offsetWidth; actEl.classList.add('on');
      clearTimeout(actTimer); actTimer = setTimeout(function () { actEl.classList.remove('on'); }, 3800);
      lastGesture = -10; api.gesture(a.ok === false ? 'doubt' : 'agree');
      if (a.ok !== false) api.mood('happy', 4);
    },
    preload: loadImgs,
    gesture: function (k) {
      if (!ACTS[k] || T - lastGesture < 2.5) return;
      lastGesture = T; act = k; actT = 0;
    },
    /** Kun holati: 'tense' | 'proud' | 'neutral' — mimika va bosh holati şunga qarab (qöl yöq) */
    dayMood: function (k) {
      const prev = dayMood;
      dayMood = k === 'tense' || k === 'proud' ? k : 'neutral';
      if (baseEmo === 'calm' || baseEmo === 'serious' || baseEmo === 'happy') baseEmo = idleEmo();
      if (dayMood !== prev && mounted && intro < 0) { lastGesture = -10; api.gesture(dayMood === 'proud' ? 'happy' : dayMood === 'tense' ? 'doubt' : 'nod'); }
    },
    mood: function (k, sec) { if (EMO[k]) { moodEmo = k; moodUntil = T + (sec || 6); } },
    say: function (text) {
      const s = norm(text);
      for (let i = 0; i < MOODS.length; i++) if (MOODS[i][1].test(s)) { api.mood(MOODS[i][0], 6); break; }
      for (let i = 0; i < GESTURES.length; i++) if (GESTURES[i][1].test(s)) { api.gesture(GESTURES[i][0]); break; }
    },
    /** Sinov uçun: paydo bölisni p (0..1) holatida bitta kadr çiziş */
    introAt: function (p) { if (ctx && mounted) { intro = p; fit(); draw(0.016); } },
    /** Gologramma jadvali. data: { title, sub, rows:[{time, end, title, block, done, note}], week, isToday } yoki null — yopiş */
    table: function (data) {
      if (!root) build();
      if (!data) { if (tblOn) { tblOn = false; root.classList.remove('tbl-on'); } return; }
      const hd = tbl.querySelector('header');
      hd.textContent = '';
      mk('b', {}, hd).textContent = data.title || 'Reja';
      mk('span', {}, hd).textContent = data.sub || '';
      tbl.classList.toggle('week', !!data.week);
      tblBody.textContent = '';
      const d = new Date(), now = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      const rows = data.rows || [];
      if (!rows.length) mk('div', { class: 'empty' }, tblBody).textContent = 'Hozirça hech narsa rejalaştirilmagan';
      rows.forEach(function (r, i) {
        const cls = 'tr' + (r.block ? ' block' : '') + (r.done ? ' done' : '') + (data.isToday && r.end && r.time <= now && now < r.end ? ' now' : '');
        const row = mk('div', { class: cls, 'data-t': r.time || '' }, tblBody);
        row.style.transitionDelay = (0.25 + i * 0.07).toFixed(2) + 's';
        mk('time', {}, row).textContent = r.time || '';
        mk('span', {}, row).textContent = (r.done ? '✓ ' : '') + (r.title || '');
        if (r.note) mk('em', {}, row).textContent = r.note;
      });
      tblBody.scrollTop = 0;
      const nowRow = tblBody.querySelector('.now');
      if (nowRow) setTimeout(function () { tblBody.scrollTop = Math.max(0, nowRow.offsetTop - 40); }, 700);
      root.classList.remove('tbl-on'); void tbl.offsetWidth;
      tblOn = true; root.classList.add('tbl-on');
      lastGesture = -10; api.gesture('present');
    },
    /** Haftalik suhbat paneli. w: weekStats javobi { from, to, done, left, byCategory, energyAvg, nextGoals } */
    weekPanel: function (w) {
      if (!root) build();
      if (!w) return;
      const hd = tbl.querySelector('header');
      hd.textContent = '';
      mk('b', {}, hd).textContent = 'Hafta xulosasi';
      mk('span', {}, hd).textContent = (w.from || '').slice(5).split('-').reverse().join('.') + ' – ' + (w.to || '').slice(5).split('-').reverse().join('.');
      tbl.classList.remove('week');
      tblBody.textContent = '';
      const sum = mk('div', { class: 'wsum' }, tblBody);
      [['Bajarildi', w.done], ['Qoldi', w.left], ['Energiya', w.energyAvg != null ? w.energyAvg : '—']].forEach(function (x) {
        const d = mk('div', {}, sum); mk('b', {}, d).textContent = String(x[1] != null ? x[1] : 0); mk('span', {}, d).textContent = x[0];
      });
      const cats = Object.keys(w.byCategory || {}).sort(function (a, b) { return w.byCategory[b] - w.byCategory[a]; }).slice(0, 4);
      const mx = cats.length ? w.byCategory[cats[0]] : 1;
      cats.forEach(function (k) {
        const m = w.byCategory[k], row = mk('div', { class: 'wcat' }, tblBody);
        mk('span', {}, row).textContent = k;
        mk('i', { style: '--w:' + Math.max(4, Math.round(m / mx * 100)) + '%' }, row);
        mk('em', {}, row).textContent = m >= 60 ? (Math.round(m / 6) / 10) + ' s' : m + ' d';
      });
      mk('div', { class: 'wh' }, tblBody).textContent = 'Kelasi hafta maqsadlari';
      api.weekGoals(w.nextGoals || [], true);
      root.classList.remove('tbl-on'); void tbl.offsetWidth;
      tblOn = true; root.classList.add('tbl-on');
      lastGesture = -10; api.gesture('present');
    },
    /** Maqsadlar: 3 ta joy; yangi saqlanganlari yonadi */
    weekGoals: function (list, quiet) {
      if (!tblBody) return;
      let slots = tblBody.querySelectorAll('.wg');
      if (!slots.length) { for (let i = 0; i < 3; i++) mk('div', { class: 'wg' }, tblBody); slots = tblBody.querySelectorAll('.wg'); }
      const n = Math.max(3, (list || []).length);
      for (let i = slots.length; i < n; i++) mk('div', { class: 'wg' }, tblBody);
      slots = tblBody.querySelectorAll('.wg');
      slots.forEach(function (g, i) {
        const t = (list || [])[i];
        g.textContent = t ? (i + 1) + '. ' + t : (i + 1) + '. …';
        g.classList.toggle('set', !!t);
        g.classList.toggle('new', !!t && !quiet);
        if (t && !quiet) setTimeout(function () { g.classList.remove('new'); }, 2500);
      });
      if (!quiet && list && list.length) { lastGesture = -10; api.gesture('agree'); api.mood('happy', 5); }
    },
    /** Solih aytgan vaqt qatorini yoritadi va unga işora qiladi */
    tableHi: function (hm) {
      if (!tblOn || !tblBody) return;
      const row = tblBody.querySelector('.tr[data-t="' + hm + '"]');
      if (!row) return;
      tblBody.querySelectorAll('.tr.hi').forEach(function (x) { x.classList.remove('hi'); });
      row.classList.add('hi');
      row.style.transitionDelay = '0s';
      const top = row.offsetTop, bh = tblBody.clientHeight;
      if (top < tblBody.scrollTop || top > tblBody.scrollTop + bh - 30) tblBody.scrollTop = Math.max(0, top - bh / 3);
      clearTimeout(hiTimer); hiTimer = setTimeout(function () { row.classList.remove('hi'); }, 3000);
      api.gesture('point');
    },
    /** Kun qismi: 'morning' | 'day' | 'night' — sinov uçun majburlaş; null — Toşkent soati böyiça */
    timeOfDay: function (p) { if (p !== undefined) { todForce = p || null; todUpdate(); } return tod; },
    cards: function (list) {
      if (!root) build();
      cards.forEach(function (c, i) {
        const it = (list || [])[i];
        c.classList.toggle('off', !it);
        if (!it) return;
        c.querySelector('b').textContent = it.start || '';
        c.querySelector('span').textContent = it.title || '';
        c.classList.toggle('done', !!it.done);
        c.classList.toggle('top', !!it.top);
      });
    },
    /** Ob-havo: { temp, text, rain } yoki null — yaşiriş */
    weather: function (w) {
      if (!root) build();
      const ok = w && (w.temp != null || w.text);
      wx.classList.toggle('off', !ok);
      if (!ok) return;
      wx.classList.toggle('rain', !!w.rain);
      wxDrops.style.display = w.rain ? '' : 'none';
      wx.querySelector('span').textContent = (w.temp != null ? Math.round(w.temp) + '°' : '') + (w.text ? ' ' + w.text : '');
    }
  };
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else run(); });
  window.SolihHolo = api;
  window.addEventListener('load', function () { setTimeout(loadImgs, 2000); });
})();

// ---------- Bayram tabrigi (Ğoya, 2026-12-31): 1-yanvar, Ramazon hayiti, Qurbon hayiti ----------
// Ilova şu kuni birinçi oçilganda Solih gologrammasi nur bilan paydo bölib, bitta gap bilan tabriklaydi.
// Kuniga bir marta (localStorage), tunda (22–06) gologramma özi xira rejimda. Qöl harakati yöq — faqat yuz va boş.
(function () {
  const KEY = 'sy_bayram';
  const TEXT = {
    yangiyil: ['Yangi yil muborak!', 'Abdulloh, bu yil barça rejalaringiz birga amalga oşsin.'],
    ramazon: ['Ramazon hayiti muborak!', 'Abdulloh, tutgan röza va ibodatlaringiz qabul bölsin.'],
    qurbon: ['Qurbon hayiti muborak!', 'Abdulloh, xonadoningizga tinçlik va baraka tilayman.']
  };
  // Intl'da hijriy taqvim bölmasa — taxminiy sanalar (O'zbekistonda e'lon qilingan kun bir kunga farq qilişi mumkin)
  const FALLBACK = { '2027-03-09': 'ramazon', '2027-05-16': 'qurbon', '2028-02-26': 'ramazon', '2028-05-05': 'qurbon', '2029-02-14': 'ramazon', '2029-04-24': 'qurbon', '2030-02-04': 'ramazon', '2030-04-13': 'qurbon' };

  // Rasmiy sana (O'zbekiston Musulmonlari idorasi e'lon qiladi) Saudiya taqvimidan 1 kun farq qilsa — şu yerga yoziladi:
  // 'YYYY-MM-DD': 'ramazon' | 'qurbon' — rasmiy kun; null — taqvim böyiça çiqqan, lekin rasman bayram emas kun. Bu röyxat hisobdan ustun.
  const OFFICIAL = {};

  /** Toşkent sanasi (YYYY-MM-DD) */
  function ymd(d) { return new Date((d ? d.getTime() : Date.now()) + 5 * 3600000).toISOString().slice(0, 10); }

  /** Berilgan kun bayrammi: 'yangiyil' | 'ramazon' | 'qurbon' | null */
  function kindOf(d) {
    const day = ymd(d);
    if (day.slice(5) === '01-01') return 'yangiyil';
    if (Object.prototype.hasOwnProperty.call(OFFICIAL, day)) return OFFICIAL[day];
    // Rasmiy röyxatda şu bayramning boşqa kuni belgilangan bölsa — hisobdagi kunni çiqarmaymiz
    try {
      const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', timeZone: 'Asia/Tashkent' }).formatToParts(d || new Date());
      const m = +((p.find((x) => x.type === 'month') || {}).value), dd = +((p.find((x) => x.type === 'day') || {}).value);
      const k = m === 10 && dd === 1 ? 'ramazon' : m === 12 && dd === 10 ? 'qurbon' : null;
      if (k) return Object.keys(OFFICIAL).some((x) => x.slice(0, 4) === day.slice(0, 4) && OFFICIAL[x] === k) ? null : k;
      if (m >= 1 && m <= 12) return null;
    } catch (e) { /* hijriy taqvim yöq */ }
    const f = FALLBACK[day] || null;
    return f && Object.keys(OFFICIAL).some((x) => x.slice(0, 4) === day.slice(0, 4) && OFFICIAL[x] === f) ? null : f;
  }

  let box = null, timer = 0;

  function hide() {
    if (!box) return;
    clearTimeout(timer);
    const b = box; box = null;
    b.classList.add('out');
    setTimeout(function () { if (window.SolihHolo && !document.body.classList.contains('talk-open')) window.SolihHolo.unmount(); b.remove(); }, 450);
  }

  function css() {
    if (document.getElementById('bayramCss')) return;
    const st = document.createElement('style'); st.id = 'bayramCss';
    st.textContent = [
      '.hbayram{position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#001936;color:#fff;transition:opacity .45s;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}',
      '.hbayram.out{opacity:0}',
      '.hbayram .holo-stage{height:min(62vh,560px)}',
      '.hbayram .hclock,.hbayram .hcards,.hbayram .hwx,.hbayram .hact{display:none!important}',
      // Bayram nuri: orqada sekin aylanadigan nur tolalari va suzuvçi nur zarralari
      '.hbayram .brays{position:absolute;left:50%;top:38%;width:160vmax;height:160vmax;transform:translate(-50%,-50%);background:repeating-conic-gradient(from 0deg,rgba(123,189,232,.10) 0 6deg,transparent 6deg 18deg);-webkit-mask:radial-gradient(circle,#000 0,transparent 55%);mask:radial-gradient(circle,#000 0,transparent 55%);animation:brot 40s linear infinite;pointer-events:none;opacity:0;transition:opacity 1.2s 1.6s;z-index:2;mix-blend-mode:screen}',
      '.hbayram .holo-stage{z-index:1}.hbayram .btxt,.hbayram button{z-index:3}',
      '.hbayram.on .brays{opacity:1}',
      '@keyframes brot{to{transform:translate(-50%,-50%) rotate(360deg)}}',
      '.hbayram .bsp{position:absolute;bottom:-10px;width:6px;height:6px;border-radius:50%;background:#BDD8E9;box-shadow:0 0 10px 2px rgba(123,189,232,.8);animation:bup linear infinite;pointer-events:none;opacity:0;z-index:2}',
      '@keyframes bup{0%{transform:translateY(0);opacity:0}15%{opacity:.9}100%{transform:translateY(-105vh);opacity:0}}',
      '.hbayram .btxt{position:relative;text-align:center;max-width:340px;padding:0 16px;margin-top:6px;opacity:0;transform:translateY(10px);transition:opacity .8s,transform .8s}',
      '.hbayram.said .btxt{opacity:1;transform:none}',
      '.hbayram .btxt b{display:block;font:700 24px/1.2 Inter,system-ui,sans-serif;color:#BDD8E9;text-shadow:0 0 18px rgba(123,189,232,.8)}',
      '.hbayram .btxt span{display:block;margin-top:6px;font:500 16px/1.4 Inter,system-ui,sans-serif;color:#E8F3FA}',
      '.hbayram button{position:relative;margin-top:18px;min-height:44px;padding:0 22px;border-radius:12px;border:1px solid rgba(189,216,233,.6);background:rgba(10,65,116,.55);color:#fff;font:600 15px/1 Inter,system-ui,sans-serif;opacity:0;transition:opacity .6s .4s}',
      '.hbayram.said button{opacity:1}',
      // Tunda: nur va zarralar xiraroq, köz qamaşmasin
      '.hbayram.night .brays{filter:none;opacity:.45}.hbayram.night .bsp{box-shadow:0 0 6px 1px rgba(123,189,232,.45)}.hbayram.night .btxt b{text-shadow:none}.hbayram.night .btxt,.hbayram.night button{filter:brightness(.8)}',
      '@media (prefers-reduced-motion:reduce){.hbayram .brays,.hbayram .bsp{animation:none}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /** Tabrikni körsatadi (kind — bayram turi) */
  function show(kind) {
    const H = window.SolihHolo;
    const t = TEXT[kind];
    if (!H || !t || box) return false;
    css();
    box = document.createElement('div'); box.className = 'hbayram'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', t[0]);
    const rays = document.createElement('div'); rays.className = 'brays'; box.appendChild(rays);
    for (let i = 0; i < 22; i++) {
      const s = document.createElement('i'); s.className = 'bsp';
      s.style.left = (4 + Math.random() * 92) + '%';
      s.style.animationDuration = (6 + Math.random() * 6).toFixed(1) + 's';
      s.style.animationDelay = (1.5 + Math.random() * 6).toFixed(1) + 's';
      const k = 3 + Math.random() * 5; s.style.width = s.style.height = k.toFixed(1) + 'px';
      box.appendChild(s);
    }
    const txt = document.createElement('div'); txt.className = 'btxt';
    const b = document.createElement('b'); b.textContent = t[0];
    const sp = document.createElement('span'); sp.textContent = t[1];
    txt.appendChild(b); txt.appendChild(sp);
    const ok = document.createElement('button'); ok.type = 'button'; ok.textContent = 'Rahmat';
    box.appendChild(txt); box.appendChild(ok);
    document.body.appendChild(box);
    H.mount(box, txt);
    if (H.timeOfDay() === 'night') box.classList.add('night');
    box.addEventListener('click', hide);
    requestAnimationFrame(function () { if (box) box.classList.add('on'); });
    // Paydo bölis tugagaç: quvnoq yuz, boş bilan salom va tabrik matni
    setTimeout(function () { if (!box) return; H.mood('happy', 10); H.gesture('greet'); box.classList.add('said'); }, 3300);
    setTimeout(function () { if (box) H.gesture('nod'); }, 6200);
    timer = setTimeout(hide, 14000);
    return true;
  }

  /** Ilova oçilganda: bugun bayram bölsa va hali körsatilmagan bölsa */
  function check() {
    const kind = kindOf();
    if (!kind) return;
    const day = ymd();
    try { if (localStorage.getItem(KEY) === day) return; } catch (e) { /* */ }
    let tries = 0;
    (function go() {
      // Kiriş ekrani, ovozli suhbat oçiq bölsa yoki «Solih» havola bilan oçilgan bölsa — kutamiz / körsatmaymiz
      const logged = (typeof getToken === 'function' && getToken()) || (typeof IN_TELEGRAM !== 'undefined' && IN_TELEGRAM);
      if (!logged || document.hidden) { if (++tries < 60) setTimeout(go, 1000); return; }
      if (document.body.classList.contains('talk-open')) return;
      if (show(kind)) { try { localStorage.setItem(KEY, day); } catch (e) { /* */ } }
    })();
  }

  window.SolihBayram = { kind: kindOf, show: show, hide: hide };
  if (!/[?&#]solih(=1)?\b/.test(location.href)) window.addEventListener('load', function () { setTimeout(check, 1200); });
})();
