// Solih — jonli ovozli suhbat (Gemini Live).
// Telefon Gemini'ga toğridan-toğri ulanadi; server (Apps Script) faqat bir martalik ruxsatnoma beradi
// va Solihning qurollarini (kalendarni öqiş, tekşiriş, özgartiriş) bajaradi.
// "Bosib gapiriş": doirani bosib turib gapirasiz, qöyib yuborsangiz — Solih javob beradi.
// Xotira: har bir gap serverga (liveLog) yoziladi, aloqa uzilsa — özi qayta ulanadi va suhbat davom etadi.
// Şunda iPhone'da Solih öz ovozini eşitib çalğimaydi va gap tugaganini taxmin qilmaydi.
// Kiriş: faqat ilovaga kirişda parol / Face ID; suhbatning özi qayta sörämaydi (Abdulloh, 2026-12-07).
// Mikrofon: bir marta olingan ruxsat (stream) ilova oçiq turganda saqlanadi — har gal qayta sörälmaydi.
// app.js dagi api(), haptic(), toast(), ico() va currentRoute() dan foydalanadi.
(function () {
  const WS_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
  // Tezlik: Gemini serveriga oldindan ulanib qöyamiz (DNS + TLS), suhbat oçilganda shu vaqt yutiladi
  try { const pc = document.createElement('link'); pc.rel = 'preconnect'; pc.href = 'https://generativelanguage.googleapis.com'; pc.crossOrigin = 'anonymous'; document.head.appendChild(pc); } catch (e) { /* */ }
  const IN_RATE = 16000;   // Gemini'ga: 16 kHz PCM
  const OUT_RATE = 24000;  // Gemini'dan: 24 kHz PCM
  const VOICE = 'Puck';    // Abdulloh tanlagan ovoz (12-03: Achird → Puck)
  const STYLE = 'dost';
  const ARM_MS = 250;      // şundan qisqa bosiş — tasodifiy teginiş, hisobga olinmaydi
  const TAIL_MS = 350;     // qöyib yuborgandan keyin gap oxiri kesilmasin
  const WAIT_MS = 15000;   // javob kelmasa — xabar beramiz
  const TOOL_LABELS = {
    get_day_plan: ['calendar', 'Rejani körib çiqyapti'],
    check_time: ['clock', 'Vaqtni tekşiryapti'],
    add_task: ['plus', 'Kalendarga yozyapti'],
    move_task: ['arrow', 'Köçiryapti'],
    set_task_status: ['check', 'Belgilayapti'],
    change_block: ['repeat', 'Jadvalni özgartiryapti'],
    remove_block: ['x', 'Jadvaldan olib taşlayapti'],
    add_block: ['plus', 'Jadvalga qöşyapti'],
    remember_face: ['user', 'Yuzni eslab qolyapti'],
    who_is_here: ['user', 'Kim borligini tekşiryapti'],
    leave_message: ['send', 'Xabarni Abdullohga yetkazyapti'],
    set_week_goals: ['check', 'Maqsadlarni saqlayapti'],
    add_expense: ['tag', 'Xarajatni yozyapti'],
    add_income: ['tag', 'Kirimni yozyapti'],
    finance_report: ['tag', 'Moliyani körib çiqyapti'],
    mac_status: ['grid', 'Kompyuterni tekşiryapti'],
    mac_command: ['grid', 'Kompyuterga buyruq beryapti']
  };
  const WRITE_TOOLS = ['add_task', 'move_task', 'set_task_status', 'change_block', 'remove_block', 'add_block', 'set_week_goals'];
  // Jadval blokini olib taşlaş / qöşiş (2027-01-01): muvaffaqiyat faqat kartadan bilinadi — «Bir neça blok mos keldi» kabi savol xato ham, amal ham emas
  const BLOCK_TOOLS = ['remove_block', 'add_block'];
  // «Aytdi-yu, qilmadi» tekşiruvi (Abdulloh, 2026-12-26: «vazifani qilmayapti»): Solih «qöşdim», «köçirdim» desa-yu,
  // gapingizdan keyin birorta amal quroli çaqirilmagan bölsa — unga bitta yaşirin «[TEKŞIRUV]» xabari ketadi: yo bajaradi, yo halol aytadi
  const DO_TOOLS = WRITE_TOOLS.concat(['add_expense', 'add_income', 'sport_log', 'health_log', 'mac_command', 'mac_stop', 'leave_message', 'remember_face']);
  const CLAIM_RE = /(qosh(ib qoy)?dim|qoydim|yoz(ib qoy)?dim|kochir(ib qoy)?dim|saqla(b qoy)?dim|belgila(b qoy)?dim|bekor qil(ib qoy)?dim|ozgartir(ib qoy)?dim|yubor(ib qoy)?dim|och(ib qoy)?dim|olib tashla(b qoy)?dim|ochir(ib qoy)?dim)/;
  // Kamera yoniq bölsa: «eslab qoldim» — yuzni saqladim degani (2027-01-01: «odamni taniştirdim, qayta kirsam tanimayapti»).
  // Kamera öçiq bölsa bu söz oddiy gap haqida bölişi mumkin — tekşirilmaydi
  // Faqat bajarildi degan gap: «eslab qolaman», «rozi bölsa eslab qolaman» — va'da, tekşirilmaydi (Test agenti, 2027-01-01)
  const FACE_CLAIM_RE = /(eslab qoldim|tanib oldim|endi taniyman|yodda saqladim|esda saqladim)/;
  const CLAIM_GAP_MS = 90000; // şunça vaqt içida haqiqiy amal bölgan bölsa — «Ha, qöşdim» kabi eslatiş, tekşirmaymiz
  // Gapingizda amal söralgan (buyruq: «qöş», «bekor qil», «köçirib qöy»…) — «qöşdingmi?» kabi savol emas. Unda 90 s ham kutilmaydi
  const ASK_RE = /(^|[^a-z])(qosh|yoz|kochir|sur|saqla|belgila|bekor qil|ozgartir|yubor|ochir|och|olib tashla|eslab qol)(ib qoy(ing|gin)?|ib yubor(ing)?|ing|gin|chi)?($|[^a-z])/;
  /** Transkripsiya eski yoki yangi yozuvda, tutuq belgili/belgisiz keladi — bitta körinişga keltiramiz */
  const fold = (s) => String(s || '').toLowerCase().replace(/[ʻʼ'‘’`]/g, '').replace(/ö/g, 'o').replace(/ğ/g, 'g').replace(/ş/g, 'sh').replace(/ç/g, 'ch');
  const WORKLET = "class P extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('pcm-cap',P);";
  const el = (id) => document.getElementById(id);

  let ws = null;          // Gemini bilan aloqa
  let ready = false;      // sozlaş tugadimi
  let closing = false;    // foydalanuvçi özi yopyaptimi
  let ctx = null;         // ovoz konteksti (iPhone uçun tugma bosilganda yaratiladi)
  let mic = null;         // { stream, src, node, sink }
  let pending = [];       // 16 kHz namunalar (yuboriliş kutilmoqda)
  let resPos = 0;
  let sources = [];       // çalinayotgan ovoz böläklari
  let nextTime = 0;
  let meUi = null, botUi = null;
  let changed = false;    // suhbatda kalendar özgardimi (yopilganda yangilaymiz)
  let workletUrl = null;
  // Bosib gapiriş holati
  let holding = false;    // barmoq doirada
  let capturing = false;  // ovozni yozib yuboryapmiz
  let started = false;    // Gemini'ga "gap boşlandi" aytildimi
  let armTimer = null, tailTimer = null, waitTimer = null;
  // Suhbat xotirasi va qayta ulaniş
  let turnMe = '', turnBot = '';  // joriy navbatdagi gaplar
  // #haftalik bilan oçilgan bölsa — eslab qolamiz (app.js yuklanişda manzilni #home ga almaştiradi); bir marta işlatiladi
  let forceWeekly = (function () {
    try { const nav = performance.getEntriesByType('navigation')[0]; return /#haftalik/.test(location.hash) || !!(nav && /#haftalik/.test(nav.name)); } catch (e) { return false; }
  })();
  let talkMode = 'chat', weekly = null;  // 'weekly' — yakşanba haftalik suhbat (10-ğoya)
  let askText = '', tableShown = false; // gologramma jadvali: joriy navbatdagi savol va körsatilganmi
  let logQueue = [];              // serverga yuborilişi kerak bölgan gaplar
  let turnMeUis = [];             // joriy navbatda ovozdan yozilgan gap pufakçalari (tuzatiş uçun)
  let lastBot = '';               // Solihning oxirgi gapi (tuzatişga kontekst)
  let logBusy = null;             // yuborilayotgan sörov
  let resumeNext = false;         // keyingi ulaniş — davom (salomsiz)
  let greeted = false;            // şu oynada Solih salom berdimi (birinçi ulanişlar rad etilsa ham salom yöqolmasin)
  let retries = 0;                // ketma-ket avtomatik qayta ulanişlar
  // Uzilmaslik (Abdulloh talabi, 2026-12-23: «uzun gapda ham uzilmasin»). Google har ulanişni ~10 daqiqada yopadi —
  // biz böş paytda jimgina yangisiga ötamiz; aloqa gap ustida uzilsa, öşa gap yangi ulanişda qayta yuboriladi.
  const IDLE_MS = 5 * 60000;      // şunça jimlikdan keyin fonda qayta ulanmaymiz (maxfiy kod qulfi ham yopila olsin); doira bosilsa — özi ulanadi
  const RETRY_MS = [0, 1000, 2000, 4000, 8000, 8000, 8000, 8000]; // internet yöqolsa: ~40 soniya urinamiz
  const LINK_MS = 15000;          // ulaniş şunçada tayyor bölmasa — qayta urinamiz
  const DEAD_MS = 8000;           // gapdan keyin Gemini'dan birorta ham belgi yöq — aloqa «ölik» (tarmoq almaşgan)
  const UTT_MAX = 3000;           // saqlanadigan gap: eng köpi 5 daqiqa (100 ms böläklar)
  // Model (2026-12-26): Google eski 3.1 ni öçiryapti → asosiy 3.8. 3.8 sozlamani ketma-ket 2 marta qabul qilmasa — şu oynada zaxira 3.1
  const MODELS = ['gemini-3.8-live', 'gemini-3.1-flash-live-preview'];
  // 3.8 ba'zan ovozli gapni «eşitib» (ACTIVITY_START) javobsiz qoladi (forum, 2026-11). Şunda öşa ovozni matnli navbat (clientContent) bilan qayta beramiz
  const STALL_MS = 5000;          // gap tugaganidan keyin şunça kutamiz: na matni, na javob kelsa — «tiqilib qoldi»
  const STALL_MAX = 450;          // qayta beriladigan ovoz: oxirgi ~45 soniya (100 ms böläklar)
  let connecting = false;         // ulaniş ketyapti (yoki qayta urinişni kutyapti)
  let connSeq = 0;                // eskirgan ulanişni ajratiş uçun raqam
  let openedAt = 0;               // joriy aloqa qaçon tayyor böldi
  let resumeHandle = null;        // Google bergan sessiya kaliti: yangi ulanişda suhbat öşa joydan davom etadi
  let sessLocked = false;         // şu sessiya qulflangan holatda oçilganmi (maxfiy kod)
  // Serverning imzoli belgisi: sessiya qulfli yoki oçiq edi. Kalit doim öz sessiyasining belgisi bilan juft yuradi, belgisiz kalit qabul qilinmaydi
  let resumeTag = null, sessTag = null; // saqlangan kalitniki va joriy sessiyaniki
  let renewSoon = false;          // Google «ulaniş tugayapti» dedi
  let asleep = false;             // uzoq jimlik: aloqa ataylab qöyib yuborilgan
  let awaiting = false;           // Solihning navbati hali tugamagan
  let toolsBusy = 0;              // bajarilayotgan qurollar
  let toldLost = false;           // «Aloqa uzildi» deb aytdikmi
  let msgAt = 0, heardAt = 0;     // Gemini'dan oxirgi xabar (har qanday) va Solihdan oxirgi böläk (ovoz, matn) vaqti
  let gotAt = 0, uttAt = 0;       // Gemini gapni tuşunganining belgisi (matni, javob, qurol) va joriy gap boşlangan vaqt
  let stallTimer = null;
  let modelIx = 0, setupFails = 0; // joriy model (MODELS) va sozlama ketma-ket necha marta rad etildi
  let handleAt = 0, answerAt = 0; // sessiya kaliti va Solihning oxirgi javobi (ovoz yoki amal) qaçon keldi
  let retryTimer = null, renewTimer = null, deadTimer = null;
  let utt = null;                 // javobi hali kelmagan gap: { chunks: [ovoz böläklari], text, ended }
  let lastUserAt = 0;             // Abdulloh oxirgi marta qaçon gapirdi yoki yozdi
  let guest = false;              // mehmon rejimi: Face ID tasdiqlanmadi
  let analyser = null;            // Solih ovozi balandligi (gologramma oğzi uçun)
  let outGain = null;             // umumiy ovoz: tunda (22–06, Toşkent) biroz pastroq; analyser'dan keyin — oğiz harakati özgarmaydi
  let acts = [];                  // şu suhbatda bajarilgan amallar — yopilganda xulosa kartasi
  let actTools = 0, doneAt = 0;   // oxirgi gapingizdan keyin çaqirilgan amal qurollari; oxirgi muvaffaqiyatli amal vaqti
  let nudged = false;             // şu gapga «[TEKŞIRUV]» yuborildimi (bir gapga bir marta)
  let fromUser = false;           // joriy navbat gapingizga javobmi (salom yoki tekşiruvga emas)
  let turnAsk = '';               // joriy gapingiz matni: unda amal söralganmi
  let claimLater = '';            // qurol işlayotganda kelgan «qöşdim» — natijasidan keyin tekşiriladi
  let endAt = 0;                  // joriy gap yopilgan (activityEnd ketgan) vaqt
  let goodIx = 0;                 // şu oynada oxirgi ulangan model: qayta bosiş şundan boşlanadi
  let wantAwake = false;          // ekran yoqiq turişi kerakmi (so'rov javobi kelgunça yopilsa ham qöyib yuborilsin)
  let reports = 0;                // şu oynada serverga yozilgan aloqa xatolari (/xatolar)
  let wake = null;                // ekranni yoqiq tutiş (Screen Wake Lock)
  // 2026-12-07: iPhone'da xotira yetmay sahifa yopildi — gologramma yengil (canvas) versiyasigaça öçiq
  const HOLO_ON = true;
  const holo = () => (HOLO_ON && window.SolihHolo) || null;

  // ---------- Oyna ----------

  const HINTS = {
    connecting: 'Bir soniya…',
    idle: 'Doirani bosib turib gapiring',
    recording: 'Eşityapman… tugatsangiz, qöyib yuboring',
    thinking: 'Solih öylayapti…',
    speaking: 'Gapini bölish uçun doirani bosing',
    muted: 'Mikrofonga ruxsat yöq — pastda yozib gaplaşing',
    off: 'Qayta ulaniş uçun doirani bosing'
  };

  function setState(s, text) {
    // "idle" va "recording" doira körinişida "listening" bilan bir xil
    el('talk').dataset.state = (s === 'idle' || s === 'recording') ? 'listening' : s;
    if (holo()) holo().state(s);
    el('talk').classList.toggle('holding', s === 'recording');
    el('talkState').textContent = text;
    el('talkHint').textContent = HINTS[s] || '';
  }

  const live = () => !!(ws && ready);
  /** Kalit oxirgi javobdan keyin kelganmi. Eskisi bilan ulansak, Solih oxirgi gaplarni bilmay qoladi */
  const freshHandle = () => !!resumeHandle && handleAt >= answerAt;
  function send(o) { try { ws.send(JSON.stringify(o)); return true; } catch (e) { return false; } }

  function idleState() {
    if (!live() && !asleep) return;
    setState(mic ? 'idle' : 'muted', 'Solih');
  }

  function bubble(cls, text) {
    const d = document.createElement('div');
    d.className = 'tmsg ' + cls;
    d.textContent = text;
    el('talkLog').appendChild(d);
    el('talkLog').scrollTop = el('talkLog').scrollHeight;
    return d;
  }

  function chip(icon, text) {
    const d = document.createElement('div');
    d.className = 'tchip';
    d.innerHTML = ico(icon) + '<span></span>';
    d.lastChild.textContent = text;
    el('talkLog').appendChild(d);
    el('talkLog').scrollTop = el('talkLog').scrollHeight;
  }

  /** Ekranda yangi alifbo: o' → ö, g' → ğ, sh → ş, ch → ç (transkripsiya eski yozuvda keladi) */
  function newAlphabet(s) {
    return s
      .replace(/([OoGg])['‘’ʻʼ]/g, (m, c) => ({ O: 'Ö', o: 'ö', G: 'Ğ', g: 'ğ' })[c])
      .replace(/SH|Sh/g, 'Ş').replace(/sh/g, 'ş')
      .replace(/CH|Ch/g, 'Ç').replace(/ch/g, 'ç');
  }

  function addText(who, text) {
    if (!text) return;
    // Matn böläk-böläk keladi: xom matnni yig'ib, har gal butunligiça aylantiramiz ("s" + "h" ikki böläkda kelişi mumkin)
    if (who === 'me') { if (!meUi) { meUi = bubble('me', ''); meUi._raw = ''; turnMeUis.push(meUi); } meUi._raw += text; meUi.textContent = newAlphabet(meUi._raw); }
    else { if (!botUi) { botUi = bubble('bot', ''); botUi._raw = ''; } botUi._raw += text; botUi.textContent = newAlphabet(botUi._raw); }
    el('talkLog').scrollTop = el('talkLog').scrollHeight;
  }

  /** «Solih bilan gaplaşiş» ikonkasi bosildi */
  function open() {
    el('talk').classList.remove('hidden');
    document.body.classList.add('talk-open');
    el('talkLog').innerHTML = '';
    meUi = null; botUi = null; changed = false; closing = false;
    haptic('light');
    // iPhone ovozni faqat tugma bosilgan zahoti yoqişga ruxsat beradi
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!ctx) ctx = new AC();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
    if (!analyser) {
      analyser = ctx.createAnalyser(); analyser.fftSize = 512;
      outGain = ctx.createGain(); analyser.connect(outGain); outGain.connect(ctx.destination);
    }
    { const h = new Date(Date.now() + 5 * 3600000).getUTCHours(); outGain.gain.value = (h >= 22 || h < 6) ? 0.7 : 1; }
    acts = []; hideActSum();
    // Gologramma: Solih ekranda, oğzi uning haqiqiy ovoziga qarab oçiladi
    if (holo()) {
      holo().mount(el('talk'), el('talk').querySelector('.talk-orb-wrap'));
      el('talk').classList.add('has-holo');
      holo().level(() => analyser);
      holo().cards([]); // vazifalar connect() da yuklanadi
    }
    guest = false;
    dropLink();
    retries = 0; resumeHandle = null; handleAt = answerAt = 0; lastUserAt = Date.now();
    // Yangi oyna doim asosiy modeldan boşlanadi (3.1 öçirilyapti); şu oyna içida qayta bosiş — oxirgi ulangan modeldan
    actTools = 0; doneAt = 0; nudged = false; reports = 0; modelIx = goodIx = 0; setupFails = 0; greeted = false;
    fromUser = false; turnAsk = ''; claimLater = ''; endAt = 0;
    keepAwake();
    startMic();
    connect();
  }

  /** Ulaniş holatini tozalaydi (yangi suhbat, yopiş, xato) */
  function dropLink() {
    connSeq++;
    clearTimeout(retryTimer); clearInterval(renewTimer); clearTimeout(stallTimer);
    connecting = false; renewSoon = false; asleep = false; awaiting = false; toldLost = false; toolsBusy = 0; utt = null;
    ws = null; ready = false;
  }

  function close() {
    closing = true;
    commitTurn();
    flushLog();
    guest = false;
    resetHold();
    camOff();
    stopMic();
    stopPlayback();
    const old = ws;
    dropLink(); resumeHandle = null;
    if (old) { try { old.close(1000, 'yopildi'); } catch (e) { /* */ } }
    letSleep();
    el('talk').classList.add('hidden');
    document.body.classList.remove('talk-open');
    if (holo()) { holo().table(null); holo().unmount(); }
    showActSum();
    if (changed) {
      // Kalendar özgargan bölsa, ekrandagi rejani yangilaymiz
      try {
        const r = currentRoute();
        if (r === 'home') loadHome();
        if (r === 'planner') loadPlanner();
      } catch (e) { /* */ }
    }
  }

  function fail(text) {
    const unsent = !!utt;
    report('fail', { note: text });
    resetHold();
    dropLink();
    setState('off', 'Ulanmagan');
    bubble('sys', text + (unsent ? ' Oxirgi gapingiz yetib bormadi, uni qayta ayting.' : ''));
    stopPlayback();
    letSleep(); // ulanmagan holatda ekran özi öçsin; doira bosilsa yana yoqiladi
  }

  /**
   * Haqiqiy uziliş sababini serverga yozamiz — /xatolar va /tekşir'da «live …» bölib körinadi (Google kodi va sababi, internet bormi).
   * Oddiy 10 daqiqalik almaşinuv yozilmaydi. Bitta oynada eng köpi 12 ta.
   */
  function report(kind, o) {
    if (reports >= 12) return;
    reports++;
    try { api('liveErr', Object.assign({ kind: kind, online: navigator.onLine !== false }, o || {})).catch(() => {}); } catch (e) { /* */ }
  }

  // Ekran özi öçmasin: iPhone qulflansa ilova fonga ketadi va suhbat yopiladi. Uzoq jimlikda (uyqu) qöyib yuboramiz — batareya
  async function keepAwake() {
    if (!navigator.wakeLock || el('talk').classList.contains('hidden')) return;
    wantAwake = true;
    if (wake) return;
    try {
      const w = await navigator.wakeLock.request('screen');
      if (!wantAwake || el('talk').classList.contains('hidden') || wake) { w.release().catch(() => {}); return; }
      wake = w;
      w.addEventListener('release', () => { if (wake === w) wake = null; });
    } catch (e) { /* ruxsat yöq yoki quvvatni tejaş rejimi — odatdagidek */ }
  }
  function letSleep() { wantAwake = false; const w = wake; wake = null; if (w) w.release().catch(() => {}); }

  /** Solih amal bajarilganini aytdi, lekin gapingizdan keyin birorta amal quroli çaqirilmadi — bir marta yaşirin tekşiruv */
  function claimCheck(said) {
    if (nudged || guest || !fromUser || !live() || holding || capturing || utt) return; // salomdagi eslatiş — tekşirilmaydi
    if (toolsBusy) { claimLater = said; return; } // qurol hali işlayapti — natijasidan keyin
    const claim = fold(said).match(CLAIM_RE) || (camStream ? fold(said).match(FACE_CLAIM_RE) : null);
    if (actTools || !claim) return;
    // Yaqinda haqiqiy amal bölgan bölsa, «Ha, qöşdim» — eslatiş bölişi mumkin; lekin şu gapingizda yangi amal söralgan bölsa — tekşiramiz
    if (Date.now() - doneAt < CLAIM_GAP_MS && !ASK_RE.test(fold(turnAsk))) return;
    nudged = true;
    const quote = String(said).replace(/\s+/g, ' ').trim().slice(-160);
    // Serverga faqat «qöşdim» sözi: gapda summa yoki karta raqami bölişi mumkin
    report('amal', { note: '«' + claim[0] + '» dedi, qurol çaqirilmadi' });
    logQueue.push({ who: 'tool', text: 'tekşiruv: Solih «' + quote.slice(-80) + '» dedi, lekin qurol çaqirilmagan edi (amal bajarilmagan)' });
    awaiting = true; heardAt = Date.now(); // holat özgarmaydi: Solih jim qolişi ham mumkin (amal oldin bajarilgan bölsa)
    send({ clientContent: { turns: [{ role: 'user', parts: [{ text: '[TEKŞIRUV] Sen hozir amal bajarilganini aytding («' + quote.slice(-100) + '»), lekin oxirgi gapimdan keyin hech qanday qurol çaqirilmadi — demak u BAJARILMAGAN. Men rozi bölgan bölsam, hoziroq tegişli qurolni çaqir va natijasini ayt. Rozilik bölmagan bölsa, «hali qilmadim» deb qisqa ayt va söra. Bu amal oldinroq qurol bilan haqiqatan bajarilgan bölsa — hech narsa dema.' }] }], turnComplete: true } });
  }

  // ---------- Ulaniş ----------

  /**
   * resume = true: davom etayotgan suhbatga qayta ulanyapmiz — Solih salom bermaydi.
   * silent = true: fonda, ekranda hech narsa özgarmaydi.
   */
  async function connect(resume, silent) {
    const my = ++connSeq;
    clearTimeout(retryTimer); retryTimer = null; clearInterval(renewTimer);
    connecting = true; asleep = false; renewSoon = false;
    if (!resume) { holoCards(); holoMood(); todayCard(); }
    if (!silent && !holding && !utt) setState('connecting', 'Ulanmoqda…');
    resumeNext = !!resume;
    if (utt) dropMe(); // bu gap qayta yuboriladi — matni ikki marta yozilmasin
    commitTurn();
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    // Yangi sessiya oçilsa, avval oxirgi gaplar va bajarilayotgan amal serverga yozilsin — ruxsatnomadagi xotiraga tuşadi
    const saved = async () => {
      for (let i = 0; toolsBusy && i < 15; i++) await pause(200);
      commitTurn();
      await Promise.race([flushLog(), pause(1500)]).catch(() => {});
    };
    // ptt: true — server ruxsatnomada avtomatik "gap tugadi" aniqlaşni öçiradi
    const ask = (handle) => Promise.race([
      api('liveToken', Object.assign({ voice: VOICE, style: STYLE, ptt: true, guest: guest, mode: talkMode, model: MODELS[modelIx] }, handle ? { resumeHandle: handle, resumeTag: resumeTag } : {})),
      pause(LINK_MS).then(() => { const e = new Error('Internet juda sekin'); e.offline = true; throw e; })
    ]);
    let r, resumed = false;
    try {
      // Kalit eskirgan bölsa — yangi sessiya: oxirgi gaplarni server xotirasidan biladi
      const handle = resume && freshHandle() ? resumeHandle : null;
      if (!handle) await saved();
      if (!resume) await pickMode();
      if (my !== connSeq) return;
      r = await ask(handle);
      resumed = !!(handle && r.ok && r.resumed);
      // Kalit ötmadi yoki maxfiy kod qulfi bu orada yopilgan/oçilgan — eski suhbat davom etmaydi, yangisi oçiladi
      if (handle && (!r.ok || (resumed && !!r.locked !== sessLocked))) {
        resumed = false;
        await saved();
        r = await ask(null);
      }
      if (my !== connSeq) return;
      if (!r.ok) throw new Error(r.error || 'Ulanib bölmadi');
      talkMode = r.mode === 'weekly' ? 'weekly' : 'chat';
    } catch (e) {
      if (my !== connSeq) return;
      if (resume && e.offline) { lost(); return; } // internet yöq — birozdan keyin yana urinamiz
      fail('Ulanib bölmadi: ' + e.message);
      return;
    }
    if (!resumed) resumeHandle = resumeTag = null;
    sessLocked = !!r.locked; sessTag = r.resumeTag || null;
    let opened = false;
    const sock = new WebSocket(WS_URL + '?access_token=' + encodeURIComponent(r.token));
    ws = sock;
    // Sessiya sozlamalari (kalit, siqiş, körsatma) ruxsatnoma içida — bu yerda faqat model nomi
    sock.onopen = () => { opened = true; sock.send(JSON.stringify({ setup: { model: 'models/' + r.model } })); };
    sock.onmessage = async (ev) => {
      if (ws !== sock) return;
      let m;
      try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : await ev.data.text()); } catch (e) { return; }
      if (ws !== sock) return;
      onServer(m);
    };
    setTimeout(() => { if (ws === sock && !ready) relink(); }, LINK_MS);
    sock.onclose = (ev) => {
      if (ws !== sock) return; // eski aloqa
      const info = { code: ev.code, reason: ev.reason || '', model: r.model, resumed: resumed };
      if (!opened) report('ulanmadi', info); // Google serveriga umuman ulanib bölmadi (odatda internet)
      else if (!ready) { // Google sozlamani qabul qilmadi — keyingi safar yangi sessiya
        resumeHandle = null; report('setup', info);
        // Şu model ketma-ket 2 marta rad etdi — keyingisiga ötamiz, röyxat tugasa boşiga qaytamiz: zaxira ham öçirilgan,
        // asosiysi esa vaqtinça rad etgan bölişi mumkin (kalit modelga bog'liq, şuning uçun yangi sessiya)
        if (++setupFails >= 2 && MODELS.length > 1) { modelIx = (modelIx + 1) % MODELS.length; setupFails = 0; resumeTag = null; }
      }
      else if (!renewSoon) report('uzildi', Object.assign(info, { secs: (Date.now() - openedAt) / 1000 })); // «tugayapti» ogohlantirişisiz uzildi
      if (ready && Date.now() - openedAt > 60000) retries = 0;
      ws = null; ready = false;
      lost(ev.reason);
    };
  }

  /** Aloqa uzildi: suhbatni özimiz tiklaymiz. Gapirilayotgan yoki javobsiz qolgan gap (utt) saqlanib turadi. */
  function lost(reason) {
    const cut = midAnswer() && !utt; // Solihning javobi yarmida qoldi
    if (cut) resumeHandle = null;    // kalitda bu savol ham, bajarilgan amal ham yöq — xotirali yangi sessiya oçamiz
    clearInterval(renewTimer);
    connecting = false; renewSoon = false; awaiting = false;
    if (!holding && !utt && Date.now() - lastUserAt > IDLE_MS) { asleep = true; letSleep(); idleState(); return; }
    if (retries >= RETRY_MS.length || document.visibilityState !== 'visible') {
      fail('Aloqa uzildi' + (reason ? ' (' + reason + ')' : '') + '. Qayta ulaniş uçun doirani bosing.');
      return;
    }
    const n = retries++;
    // Birinçi uriniş bir zumda bitadi — uni aytib ötirmaymiz
    if ((n > 0 || cut) && !toldLost) { toldLost = true; bubble('sys', 'Aloqa uzildi — qayta ulanyapman…'); }
    connecting = true; resumeNext = true;
    retryTimer = setTimeout(() => connect(true, n === 0 && !cut), RETRY_MS[n]);
  }

  /** Aloqa tirikka öxşaydi, lekin javob bermayapti: öşani taşlab, yangisini oçamiz */
  function relink() {
    const old = ws;
    ws = null; ready = false;
    try { old.close(1000, 'javob yöq'); } catch (e) { /* */ }
    lost();
  }

  // Internet qaytdi yoki Wi-Fi ↔ mobil almaşdi
  window.addEventListener('online', () => {
    if (connecting && !ws && retryTimer) connect(true); // navbatdagi urinişni kutib ötirmaymiz
    else if (live()) renewLater();                      // eski ulaniş odatda «ölik» qoladi
  });

  /** Solih hozir javob beryaptimi (navbat tugadi degan belgi kelmay qolsa ham 3 soniya jimlik — tugagani) */
  const midAnswer = () => awaiting && (el('talk').dataset.state === 'thinking' || Date.now() - heardAt < 3000);

  /** Ulanişni almaştiriş kerak (Google «tugayapti» dedi): birinçi qulay paytda */
  function renewLater() {
    renewSoon = true;
    clearInterval(renewTimer);
    renewTimer = setInterval(renew, 500);
    renew();
  }

  /** Gap ham, javob ham yöq paytda jimgina yangi ulanişga ötamiz */
  function renew() {
    if (!renewSoon || !live() || holding || capturing || utt || toolsBusy || midAnswer()) return;
    if (resumeHandle && !freshHandle() && Date.now() - answerAt < 4000) return; // oxirgi javobni ham oladigan yangi kalit kelsin
    clearInterval(renewTimer);
    const old = ws;
    ws = null; ready = false; renewSoon = false;
    try { old.close(1000, 'yangilaş'); } catch (e) { /* */ }
    if (Date.now() - lastUserAt > IDLE_MS) { asleep = true; letSleep(); idleState(); return; }
    connect(true, true);
  }

  /** Joriy gapning ekrandagi yarim matnini olib taşlaydi (qayta yuborilganda yangisi keladi) */
  function dropMe() {
    turnMe = ''; askText = '';
    turnMeUis.forEach((u) => u.remove());
    turnMeUis = []; meUi = null;
  }

  /** Javobsiz qolgan gapni yangi ulanişda boşidan yuboramiz; hali gapirayotgan bölsa — davomi jonli ketadi */
  function replay() {
    if (utt.chunks.length || !utt.text) {
      beginTurn();
      utt.chunks.forEach(sendAudio);
      if (!utt.ended) return;
      stopCamLoop();
      endAt = Date.now();
      send({ realtimeInput: { activityEnd: {} } });
      armStall();
    }
    if (utt.text) sendTyped(utt.text);
    awaiting = true;
    if (!holding) setState('thinking', 'Solih');
    startWait();
  }

  // ---------- Suhbat xotirasi ----------

  /** Tugagan navbatni (Abdulloh + Solih gapi) yuboriş navbatiga qöyamiz */
  function commitTurn() {
    if (turnMe.trim()) queueMe(turnMe.trim());
    if (turnBot.trim()) { lastBot = turnBot.trim(); logQueue.push({ who: 'bot', text: lastBot }); }
    turnMe = ''; turnBot = ''; askText = ''; tableShown = false;
    if (logQueue.length) flushLog();
  }

  /**
   * Abdullohning gapi: ovozdan yozilgan matn ba'zan rus/turk tiliga yoki kirillga ötib ketadi —
   * serverda (liveFix) aynan aytilgan özbekça gapga tuzatib, pufakçada ham, xotirada ham almaştiramiz.
   * Qölda yozilgan gap (pufakçasi ovozdan emas) tuzatilmaydi.
   */
  function queueMe(text) {
    const uis = turnMeUis; turnMeUis = [];
    const item = { who: 'me', text: text };
    if (uis.length) {
      item.p = api('liveFix', { text: text, prev: lastBot })
        .then((r) => {
          if (!r || !r.ok || !r.text) return;
          item.text = r.text;
          uis[0].textContent = r.text;
          uis.slice(1).forEach((u) => u.remove());
        })
        .catch(() => {});
    }
    logQueue.push(item);
  }

  /** Navbatdagi gaplarni serverga yuboradi (xato bölsa keyinroq yana urinadi) */
  function flushLog() {
    if (guest) { logQueue = []; return Promise.resolve(); } // mehmon suhbati Abdullohning xotirasiga yozilmaydi
    if (logBusy) return logBusy.then(() => (logQueue.length ? flushLog() : null));
    if (!logQueue.length) return Promise.resolve();
    const items = logQueue; logQueue = [];
    // Avval gaplar tuzatilsin (6 soniyadan köp kutmaymiz)
    const fixes = items.map((x) => x.p).filter(Boolean);
    const wait = fixes.length ? Promise.race([Promise.all(fixes), new Promise((r) => setTimeout(r, 6000))]) : Promise.resolve();
    logBusy = wait.then(() => api('liveLog', { items: items.map((x) => ({ who: x.who, text: x.text })) }))
      .then((r) => { if (!r || !r.ok) logQueue = items.concat(logQueue); })
      .catch(() => { logQueue = items.concat(logQueue); })
      .then(() => { logBusy = null; });
    return logBusy;
  }

  function onServer(m) {
    msgAt = Date.now();
    const sc0 = m.serverContent;
    // Gemini şu gapni olganining belgisi: gap matni — istalgan payt; qurol va javob — faqat gap yopilgandan keyin
    // (undan oldingisi bölingan eski javobning dumi). «interrupted» — belgi emas
    const afterEnd = endAt >= uttAt && msgAt >= endAt;
    if ((sc0 && sc0.inputTranscription && sc0.inputTranscription.text) || (afterEnd && (m.toolCall || (sc0 && (sc0.modelTurn || sc0.turnComplete || (sc0.outputTranscription && sc0.outputTranscription.text)))))) gotAt = msgAt;
    const ru = m.sessionResumptionUpdate;
    if (ru && ru.resumable && ru.newHandle) { resumeHandle = ru.newHandle; resumeTag = sessTag; handleAt = msgAt; }
    if (m.goAway) { renewLater(); return; }
    if (m.setupComplete) {
      ready = true; connecting = false; openedAt = Date.now(); setupFails = 0; goodIx = modelIx;
      // Oldingi ulanişlar sozlamada rad etilgan bölsa, salom hali yöq: gap ham bölmasa — bu ham suhbat boşi
      const again = resumeNext && (greeted || !!utt);
      resumeNext = false;
      if (again) {
        // Qayta ulandik: salom yöq, Solih suhbatni biladi
        if (utt) replay();
        else if (!holding && !sources.length) idleState();
        if (toldLost) { toldLost = false; bubble('sys', guest ? 'Aloqa tiklandi' : 'Aloqa tiklandi — davom eting'); }
        return;
      }
      toldLost = false;
      idleState();
      if (talkMode === 'weekly' && weekly && holo()) holo().weekPanel(weekly);
      // Solih suhbatni özi boşlaydi: bugun gaplaşmagan bölsangiz — salom, aks holda «Ha, eşitaman» (bu matn ekranda körinmaydi)
      awaiting = true; heardAt = Date.now(); greeted = true; fromUser = false;
      send({ clientContent: { turns: [{ role: 'user', parts: [{ text: '[BOŞLANDI]' }] }], turnComplete: true } });
      return;
    }
    // Qurol çaqirildi yoki Solih gapira boşladi — gap yetib borgan, uni qayta yubormaymiz (amal ikki marta bajarilmasin)
    if (m.toolCall || m.serverContent) heardAt = msgAt;
    if (m.toolCall || (m.serverContent && m.serverContent.modelTurn)) answerAt = msgAt;
    if (m.toolCall) { if (utt && utt.ended) utt = null; clearWait(); runTools(m.toolCall.functionCalls || []); return; }
    const sc = m.serverContent;
    if (!sc) return;
    if (utt && utt.ended && (sc.modelTurn || (sc.outputTranscription && sc.outputTranscription.text) || sc.turnComplete)) utt = null;
    if (sc.interrupted) { awaiting = false; stopPlayback(); botUi = null; if (turnBot) turnBot += ' …(bölindi)'; commitTurn(); }
    if (sc.inputTranscription && sc.inputTranscription.text) { botUi = null; turnMe += sc.inputTranscription.text; askText += sc.inputTranscription.text; turnAsk += sc.inputTranscription.text; addText('me', sc.inputTranscription.text); }
    if (sc.outputTranscription && sc.outputTranscription.text) { clearWait(); meUi = null; turnBot += sc.outputTranscription.text; addText('bot', sc.outputTranscription.text); if (holo()) { holo().say(sc.outputTranscription.text); holoTableCheck(sc.outputTranscription.text); } }
    ((sc.modelTurn && sc.modelTurn.parts) || []).forEach((p) => {
      if (p.inlineData && p.inlineData.data && !holding) { clearWait(); play(p.inlineData.data); }
    });
    if (sc.turnComplete) {
      const said = turnBot;
      meUi = null; botUi = null;
      commitTurn();
      retries = 0; awaiting = false;
      if (!sources.length && !holding && el('talk').dataset.state === 'thinking') idleState();
      claimCheck(said);
      renew();
    }
  }

  /** Solih qurol çaqirdi: serverda bajaramiz va natijani qaytaramiz */
  async function runTools(calls) {
    setState('thinking', 'Solih');
    // Abdullohning gapi qurol natijasidan oldin yozilsin (tartib saqlansin)
    if (turnMe.trim()) { queueMe(turnMe.trim()); turnMe = ''; }
    let unlockedNow = false;
    const sock = ws;
    toolsBusy++;
    const responses = await Promise.all(calls.map(async (fc) => {
      if (DO_TOOLS.indexOf(fc.name) !== -1) actTools++; // amal quroli çaqirildi — «aytdi-yu, qilmadi» emas
      const lb = TOOL_LABELS[fc.name] || ['sparkles', fc.name];
      chip(lb[0], lb[1]);
      if (holo()) holo().gesture(fc.name === 'get_day_plan' || fc.name === 'check_time' ? 'point' : 'think');
      if (fc.name === 'get_day_plan' && fc.args && fc.args.date) holoTable('day', String(fc.args.date));
      if (LOCAL_TOOLS[fc.name]) return runLocal(fc); // yuz qurollari telefonning özida: yuz izi serverga ketmaydi
      let result, r0 = null;
      try {
        const r = await api('liveTool', { name: fc.name, args: fc.args || {}, model: MODELS[modelIx] });
        r0 = r;
        result = r.result || r.error || 'Javob yöq';
        if (fc.name === 'verify_code' && r.unlocked) { unlockedNow = true; resumeHandle = null; sessTag = r.resumeTag || null; }
        // Moliya / Mac amali: ekranda tasdiq kartasi «Bekor qiliş» tugmasi bilan
        if (r.card) {
          confirmCard(r.card);
          acts.push({ card: r.card });
          logQueue.push({ who: 'tool', text: fc.name + ' ' + JSON.stringify(fc.args || {}) + ' → ' + String(result).slice(0, 200) });
        }
      } catch (e) {
        result = 'XATO: ' + e.message;
      }
      const block = BLOCK_TOOLS.indexOf(fc.name) !== -1;
      if (DO_TOOLS.indexOf(fc.name) !== -1 && (block ? !!(r0 && r0.card) : !/^XATO|topilmadi|Saqlanmadi|Yozilmadi|Bajarilmadi|Nomalum/.test(String(result)))) doneAt = Date.now();
      if (WRITE_TOOLS.indexOf(fc.name) !== -1) {
        const okRes = block ? !!(r0 && r0.card) : !/^XATO|topilmadi|Saqlanmadi/.test(result);
        if (okRes) { changed = true; haptic('success'); }
        // Blok topilmasa yoki Solih aniqlaştirişi kerak bölsa — gologrammada «Bajarilmadi» emas, u özi söraydi
        if (holo() && (okRes || !block)) holo().action(actionCard(fc.name, fc.args || {}, okRes));
        // Kartasiz yozuv amali (köçiriş, holat, blok) — xulosada «bekor»siz qator
        if (okRes && !acts.some((x) => x.call === fc.id) && !(r0 && r0.card)) { const ac = actionCard(fc.name, fc.args || {}, true); acts.push({ call: fc.id, title: ac.text || ac.title, sub: ac.title }); }
        if (holo() && okRes && fc.name === 'set_week_goals') holo().weekGoals((fc.args && fc.args.goals) || []);
        // Bajarilgan amal xotiraga: Solih uni qayta bajarmaydi (card bilan kelgan bölsa yuqorida yozilgan — ikki marta emas)
        if (!(r0 && r0.card)) logQueue.push({ who: 'tool', text: fc.name + ' ' + JSON.stringify(fc.args || {}) + ' → ' + String(result).slice(0, 200) });
      }
      return { id: fc.id, name: fc.name, response: { result: result } };
    }));
    toolsBusy = Math.max(0, toolsBusy - 1);
    if (live() && ws === sock) send({ toolResponse: { functionResponses: responses } });
    if (claimLater && !toolsBusy) { const said = claimLater; claimLater = ''; claimCheck(said); }
    // Kod töğri: «Kod töğri» deyişi uçun biroz kutib, töliq (qulfsiz) suhbat bilan qayta ulanamiz
    if (unlockedNow) {
      setTimeout(() => {
        if (closing) return;
        const old = ws;
        resetHold();
        stopPlayback();
        dropLink();
        resumeHandle = null; // qulflangan suhbat davom etmaydi: töliq körsatma bilan yangisi oçiladi
        toldLost = true;
        if (old) { try { old.close(1000, 'kod töğri'); } catch (e) { /* */ } }
        guest = false;
        bubble('sys', '🔓 Kod töğri');
        connect(true);
      }, 2500);
    }
    if (changed) holoCards();
    flushLog();
  }

  function sendText(e) {
    e.preventDefault();
    const t = el('talkText').value.trim();
    if (!t) return;
    if (!live() && connecting && !resumeNext) { toast('⚠️ Solih hali ulanmagan'); return; } // birinçi ulaniş
    lastUserAt = Date.now();
    keepAwake();
    stopPlayback();
    meUi = null; botUi = null;
    bubble('me', t);
    el('talkText').value = '';
    setState('thinking', 'Solih');
    startWait();
    if (live()) { utt = { chunks: [], text: t, ended: true }; awaiting = true; sendTyped(t); return; }
    // Aloqa yöq: xabar saqlanadi va ulanişi bilan ketadi
    utt = { chunks: utt ? utt.chunks : [], text: utt && utt.text ? utt.text + '\n' + t : t, ended: true };
    if (!connecting) { closing = false; retries = 0; modelIx = goodIx; setupFails = 0; connect(true, true); }
  }

  /** Yozma gapni Gemini'ga beradi. Kamera yoqiq bölsa — avval kadr (tartib uçun biroz oldinroq) */
  function sendTyped(t) {
    commitTurn();
    actTools = 0; nudged = false; fromUser = true; turnAsk = t; claimLater = '';
    turnMe = t; askText = t;
    const sock = ws;
    const go = () => { if (ws === sock) send({ clientContent: { turns: [{ role: 'user', parts: [{ text: t }] }], turnComplete: true } }); };
    if (sendFrame()) setTimeout(go, 250); else go();
  }

  // ---------- Bosib gapiriş ----------

  /** Barmoq doiraga tegdi */
  function onPress(e) {
    e.preventDefault();
    haptic('light');
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    lastUserAt = Date.now();
    keepAwake();
    // Aloqa yöq (uzoq jimlik yoki uzilgan): ulanişni boşlaymiz, gapni esa hoziroq yozib boramiz — ulangaç özi ketadi
    if (!ws && !connecting) {
      const wasAsleep = asleep;
      closing = false; retries = 0; modelIx = goodIx; setupFails = 0;
      connect(el('talkLog').children.length > 0, wasAsleep); // şu oynada gaplaşgan bölsak — davom
    }
    if (!mic) { startMic(); toast('🎙 Mikrofon yoqilyapti — yana bir bosing'); return; }
    if (!live() && !resumeNext) return; // birinçi ulaniş: avval Solih salom beradi
    try { el('talkOrb').setPointerCapture(e.pointerId); } catch (err) { /* */ }
    clearTimeout(tailTimer);
    if (capturing && started) endActivity(); // oldingi gapning "dumi" hali yuborilmagan bölsa
    clearWait();
    stopPlayback(); // Solih gapirayotgan bölsa — darhol jim böladi
    holding = true; capturing = true; started = false;
    pending = []; resPos = 0;
    setState('recording', 'Eşityapman');
    // Juda qisqa teginiş gap hisoblanmaydi
    armTimer = setTimeout(() => {
      if (!holding) return;
      started = true;
      meUi = null; botUi = null;
      // Oldingi gap hali javobsiz bölsa — bittaga qöşamiz: aloqa uzilsa ikkalasi ham saqlanib qoladi
      if (utt) { utt.ended = false; utt.again = false; } else utt = { chunks: [], text: '', ended: false };
      if (live()) beginTurn();
      flushMic();
    }, ARM_MS);
  }

  /** Gap boşlandi: Gemini'ga belgi va (kamera yoqiq bölsa) birinçi kadr */
  function beginTurn() {
    actTools = 0; nudged = false; fromUser = true; turnAsk = ''; claimLater = ''; // yangi gap: «aytdi-yu, qilmadi» tekşiruvi qaytadan
    uttAt = Date.now(); clearTimeout(stallTimer);
    send({ realtimeInput: { activityStart: {} } });
    sendFrame(); startCamLoop();
  }

  /** Barmoq qöyib yuborildi */
  function onRelease() {
    if (!holding) return;
    holding = false;
    clearTimeout(armTimer);
    el('talkOrb').style.setProperty('--lvl', 0);
    if (!started) {
      capturing = false; pending = [];
      if (live() || asleep) idleState(); else setState('connecting', 'Ulanmoqda…');
      el('talkHint').textContent = 'Bosib turib gapiring, keyin qöyib yuboring';
      renew();
      return;
    }
    haptic('light');
    setState('thinking', 'Solih');
    // Gapning oxirgi böğini kesib qöymaslik uçun biroz kutamiz
    tailTimer = setTimeout(endActivity, TAIL_MS);
  }

  /** Gapni yopamiz: Solih endi javob beradi */
  function endActivity() {
    clearTimeout(tailTimer);
    capturing = false;
    if (!started) return;
    started = false;
    flushMic();
    stopCamLoop();
    if (utt) utt.ended = true;
    lastUserAt = Date.now();
    if (live()) { sendFrame(); awaiting = true; endAt = Date.now(); send({ realtimeInput: { activityEnd: {} } }); armStall(); }
    startWait();
  }

  function resetHold() {
    clearTimeout(armTimer); clearTimeout(tailTimer); clearWait();
    holding = false; capturing = false; started = false; pending = [];
    stopCamLoop();
  }

  /**
   * Gap ketdi, Gemini aloqada (xabar keldi), lekin na gap matni, na javob, na qurol — 3.8 ning «tiqilib qoliş» holati.
   * Öşa ovozni bir marta matnli navbat (clientContent, inlineData) bilan qayta beramiz: forumda bu yöl doim javob olgan.
   * Gemini umuman jim bölsa (aloqa ölik) — bu emas, startWait'dagi qayta ulaniş işlaydi.
   */
  function armStall() {
    clearTimeout(stallTimer);
    const sock = ws, u = utt;
    let since = Date.now();
    const tick = () => {
      if (ws !== sock || !live() || !u || utt !== u || !u.ended || u.viaText || holding || capturing) return;
      if (gotAt >= uttAt) return; // Gemini gapni oldi
      // Sekin internet: gap hali telefondan ketib bölmagan, Gemini uni olmagan — ketgaçgina yana STALL_MS kutamiz
      if ((sock.bufferedAmount || 0) > 0) since = Date.now();
      const left = STALL_MS - (Date.now() - since);
      if (left > 0) { stallTimer = setTimeout(tick, Math.min(left, 1000)); return; }
      if (msgAt < uttAt) return; // Gemini umuman jim — bu tiqiliş emas (startWait qayta ulaydi)
      audioAsTurn(u);
    };
    stallTimer = setTimeout(tick, 1000);
  }

  function audioAsTurn(u) {
    const parts = u.chunks.slice(-STALL_MAX);
    if (!parts.length) return;
    u.viaText = true;
    let bin = '';
    for (let i = 0; i < parts.length; i++) bin += atob(parts[i]);
    report('stall', { model: MODELS[modelIx], note: Math.round(bin.length / 32000) + ' s ovoz matnli navbat bilan qayta berildi' });
    if (!turnMeUis.length) bubble('me', '🎙 …');
    awaiting = true; heardAt = Date.now();
    send({ clientContent: { turns: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/pcm;rate=' + IN_RATE, data: btoa(bin) } }] }], turnComplete: true } });
  }

  /** Javob uzoq kelmasa — Abdullohga aytamiz */
  function startWait() {
    clearWait();
    const from = Date.now();
    let queued = Infinity;
    const check = () => {
      if (!live() || !utt || !utt.ended || utt.again || msgAt >= from) return;
      const q = ws.bufferedAmount || 0;
      if (q && q < queued) { queued = q; deadTimer = setTimeout(check, 2000); return; } // sekin internet: gap hali ketyapti
      utt.again = true; // bir marta: yangi ulanişda ham jim bölsa — odatdagi xabar çiqadi
      relink();
    };
    deadTimer = setTimeout(check, DEAD_MS);
    waitTimer = setTimeout(() => {
      if (el('talk').dataset.state !== 'thinking') return;
      if (!live()) { startWait(); return; } // hali ulanyapti: natijani ulaniş özi aytadi
      utt = null; awaiting = false;
      idleState();
      bubble('sys', 'Solih javob bermadi. Yana bir bosib ayting yoki pastga yozing.');
      renew();
    }, WAIT_MS);
  }

  function clearWait() { clearTimeout(waitTimer); clearTimeout(deadTimer); waitTimer = null; }

  // ---------- Gologramma kartalari: bugungi yaqin vazifalar ----------

  async function holoCards() {
    if (!holo() || guest) { if (holo()) holo().cards([]); return; }
    try {
      const r = await api('days', { from: ymd(today(0)), count: 1 });
      const items = ((r.days && r.days[0] && r.days[0].items) || []).filter((x) => x.kind === 'task' && x.group !== 'prayer' && x.status !== 'Bekor'); // namozlar kartalarda emas
      const d = new Date();
      const now = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      // Avval hali bajarilmagan va tugamagan vazifalar, yetmasa — bugungi qolganlari
      const next = items.filter((x) => x.status !== 'Bajarildi' && x.end >= now);
      const rest = items.filter((x) => next.indexOf(x) === -1);
      // Kunning asosiy işi (server days[0].top beradi) — doim birinçi karta
      const top = r.days && r.days[0] && r.days[0].top;
      let list = next.concat(rest);
      const ti = top ? list.findIndex((x) => (top.id && x.id === top.id) || x.title === top.title) : -1;
      if (ti > 0) list.unshift(list.splice(ti, 1)[0]);
      holo().cards(list.slice(0, 3).map((x, i) => ({ start: x.start, title: String(x.title || '').replace(/^(✅|✖️)\s*/, ''), done: x.status === 'Bajarildi', top: ti >= 0 && i === 0 })));
      if (holo().weather) holo().weather(r.weather || null); // ob-havo (bölsa)
    } catch (e) { /* kartalar majburiy emas */ }
  }

  /**
   * Suhbat turi: yakşanba kuni kelasi hafta maqsadlari hali qöyilmagan bölsa — haftalik suhbat.
   * Qölda: manzilda #haftalik bölsa (masalan eslatmadan) — har qanday kuni.
   */
  async function pickMode() {
    talkMode = 'chat'; weekly = null;
    if (guest) return;
    const force = forceWeekly || /haftalik/.test(location.hash || '');
    forceWeekly = false;
    if (!force && new Date().getDay() !== 0) return;
    try {
      const w = await Promise.race([api('weekStats', {}), new Promise((res) => setTimeout(() => res(null), 2500))]);
      if (w && w.ok && (force || !(w.nextGoals || []).length)) { weekly = w; talkMode = 'weekly'; }
    } catch (e) { /* oddiy suhbat */ }
  }

  /**
   * 4-ğoya: kun holatiga qarab gologramma kayfiyati.
   * Jiddiy — moliya limiti oşgan yoki vaqti ötgan bajarilmagan vazifa bor; xursand — bugungi hamma vazifa bajarilgan.
   */
  async function holoMood() {
    const h = holo();
    if (!h || !h.dayMood || guest) return;
    try {
      const [dg, fin] = await Promise.all([
        api('digest', {}).catch(() => null),
        api('finance', { op: 'overview' }).catch(() => null)
      ]);
      const warn = !!(fin && fin.ok && fin.balance && fin.balance.warn);
      const d = new Date(), now = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      const left = (dg && dg.ok && dg.left) || [];
      const overdue = left.filter((t) => t.status === 'Keçikdi' || (t.status !== 'Jarayonda' && t.start && t.start < now)).length;
      const allDone = dg && dg.ok && dg.done > 0 && !left.length;
      h.dayMood(warn || overdue ? 'tense' : allDone ? 'proud' : 'neutral');
    } catch (e) { /* kayfiyat majburiy emas */ }
  }

  /** 6-ğoya: «Bugun nima gaplaşdik» — suhbat tepasida 3–5 qatorlik xulosa (server liveToday) */
  async function todayCard() {
    if (guest) return;
    try {
      const r = await api('liveToday', {});
      const lines = (r && r.ok && r.lines) || [];
      if (!lines.length || closing) return;
      if (!document.getElementById('tsumCss')) {
        const st = document.createElement('style'); st.id = 'tsumCss';
        st.textContent = '.tsum{align-self:stretch;margin:2px 0 6px;padding:10px 12px;border-radius:14px;border:1px solid var(--line);background:var(--surface-2);color:var(--text);font-size:14px;line-height:1.4}' +
          '.tsum b{display:flex;justify-content:space-between;align-items:center;color:var(--c6);font-size:13px;font-weight:700;margin-bottom:4px}' +
          '.tsum ul{margin:0;padding-left:18px}.tsum li{margin:2px 0}.tsum.min ul{display:none}.tsum b span{color:var(--c5);font-weight:500}';
        document.head.appendChild(st);
      }
      const box = document.createElement('div');
      box.className = 'tsum';
      const hd = document.createElement('b'); hd.textContent = 'Bugun nima gaplaşdik';
      const tg = document.createElement('span'); tg.textContent = 'yaşiriş'; hd.appendChild(tg);
      const ul = document.createElement('ul');
      lines.slice(0, 5).forEach((t) => { const li = document.createElement('li'); li.textContent = newAlphabet(String(t).replace(/^\s*([-•*–]|\d+[.)])\s+/, '')); ul.appendChild(li); });
      box.appendChild(hd); box.appendChild(ul);
      box.onclick = () => { box.classList.toggle('min'); tg.textContent = box.classList.contains('min') ? 'körsatiş' : 'yaşiriş'; };
      const log = el('talkLog');
      log.insertBefore(box, log.firstChild);
    } catch (e) { /* xulosa majburiy emas */ }
  }

  // ---------- Ovozda tasdiq kartasi (moliya va Mac amallari) ----------

  const sum = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const MAC_ACT = { open_app: 'Oçiş', quit_app: 'Yopiş', list_apps: 'Ilovalar röyxati', front_app: 'Oldindagi ilova', open_url: 'Sahifani oçiş', search_web: 'Qidiriş', find_files: 'Fayl qidiriş', open_file: 'Faylni oçiş', reveal: 'Finder\'da körsatiş', screenshot: 'Skrinşot', say: 'Gapirtiriş', notify: 'Bildiriş', volume: 'Ovoz balandligi', mute: 'Ovozsiz', clipboard_get: 'Buferni öqiş', clipboard_set: 'Buferga yoziş', status: 'Holat', run_shortcut: 'Shortcut', lock: 'Qulflaş', type_text: 'Matn yoziş', shell: 'Buyruq', trash: 'Savatga', sleep: 'Uyqu rejimi', restart: 'Qayta yoqiş', shutdown: 'Öçiriş', check_perms: 'Ruxsatlarni tekşiriş', open_settings: 'Ruxsat sahifasi',
    tg_send: 'Telegram\'ga yoziş', tg_chat: 'Telegram çatini oçiş', tg_open: 'Telegram\'da oçiş', settings: 'Sozlamalar', wifi: 'Wi-Fi', dark_mode: 'Tun rejimi', brightness: 'Yorug\'lik', send_file: 'Faylni yuboriş', recent_files: 'Oxirgi fayllar', list_dir: 'Papka içi', fetch_url: 'Sayt xulosasi', agent: 'Köp qadamli iş', macro: 'Tayyor buyruq', key: 'Tugma', click: 'Bosiş',
    write_text: 'Faylga yoziş', make_dir: 'Papka yaratiş', copy: 'Nusxalaş', move: 'Köçiriş', rename: 'Nomini özgartiriş', zip: 'Arxivlaş', unzip: 'Arxivni oçiş', download: 'Yuklab oliş', browser_tab: 'Brauzer tabi', defaults: 'Tizim sozlamasi', list_shortcuts: 'Shortcutlar', file_info: 'Fayl haqida', read_text: 'Faylni öqiş', double_click: 'Ikki marta bosiş', right_click: 'Öng tugma', move_mouse: 'Sichqoncha', drag: 'Süriş', scroll: 'Aylantiriş', menu: 'Menyu', ui_elements: 'Oyna elementlari', log_tail: 'Mac jurnali', version: 'Mac versiyasi' };
  const MAC_ST = { queued: 'Navbatda', sent: 'Yuborildi', confirm: 'Tasdiq kutilmoqda', done: 'Bajarildi', cancel: 'Bekor qilindi', expired: 'Muddati ötdi', lost: 'Javob kelmadi' };

  /** Karta matni: «50 000 söm — Ovqat» yoki «Telegram'ni oçiş — Navbatda» */
  function cardText(c) {
    if (c.type === 'finance') {
      return { title: (c.kind === 'in' ? '+' : '') + sum(c.amount) + ' söm — ' + (c.category || 'Boşqa'), sub: [c.kind === 'in' ? 'Kirim' : 'Xarajat', c.note, c.card].filter(Boolean).join(' · ') };
    }
    if (c.type === 'task') { const dd = /^\d{4}-\d{2}-\d{2}$/.test(String(c.date || '')) ? String(c.date).slice(5).split('-').reverse().join('.') : ''; return { title: c.title || 'Vazifa', sub: ['Vazifa', [dd, c.start].filter(Boolean).join(' ')].filter(Boolean).join(' · ') }; }
    if (c.type === 'block') return { title: c.title || 'Kun tartibi', sub: c.sub || 'Kun tartibi' };
    if (c.type === 'mac') return { title: [MAC_ACT[c.action] || c.action, c.action === 'tg_send' ? (c.to || c.target) : c.target].filter(Boolean).join(' — '), sub: (c.action === 'tg_send' && c.text ? '«' + String(c.text) + '»\n' : 'Kompyuter · ') + (MAC_ST[c.status] || c.status || '') };
    return { title: 'Bajarildi', sub: '' };
  }

  function cardCss() {
    if (document.getElementById('tcardCss')) return;
    const st = document.createElement('style'); st.id = 'tcardCss';
    st.textContent = '.tcard{align-self:flex-start;display:flex;align-items:center;gap:10px;max-width:92%;padding:9px 10px 9px 12px;border-radius:14px;border:1.5px solid var(--c6);background:var(--surface-2);color:var(--text)}' +
      '.tcard i{flex:none;width:24px;height:24px;border-radius:50%;background:var(--c6);position:relative}' +
      '.tcard i::after{content:"";position:absolute;left:8px;top:4px;width:6px;height:11px;border:solid var(--c1);border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}' +
      '.tcard div{flex:1;min-width:0}.tcard b{display:block;font-size:15px;font-weight:700}.tcard span{display:block;font-size:13px;color:var(--c5)}' +
      '.tcard button{flex:none;min-height:44px;padding:0 12px;border-radius:12px;border:1px solid var(--line);background:none;color:var(--c6);font:600 14px/1 inherit}' +
      '.tcard.confirm{flex-wrap:wrap}.tcard .tconf{flex:0 0 100%;display:flex;gap:8px}.tcard span{white-space:pre-wrap;word-break:break-word;max-height:140px;overflow-y:auto}' +
      '.tcard.confirm i{background:var(--c4)}.tcard.confirm i::after{content:"?";left:0;top:0;width:24px;height:24px;border:0;transform:none;text-align:center;font:700 15px/24px system-ui;color:var(--c1,#fff)}.tconf button{flex:1}.tconf .yes{background:var(--c6);color:var(--c1);border-color:var(--c6)}' +
      '.tcard.undone{border-color:var(--line);opacity:.75}.tcard.undone b{text-decoration:line-through}.tcard.undone i{background:var(--c4)}' +
      '.tcard.undone i::after{left:6px;top:11px;width:12px;height:0;border-width:2.5px 0 0 0;transform:none}';
    document.head.appendChild(st);
  }

  /** Server qaytargan card → çatda kiçik karta; undo bölsa «Bekor qiliş» tugmasi (api undoCard) */
  function confirmCard(c) {
    if (!c || !c.type) return;
    cardCss();
    const t = cardText(c);
    const box = document.createElement('div');
    box.className = 'tcard';
    box.dataset.type = c.type; box.dataset.id = c.id || '';
    box.appendChild(document.createElement('i'));
    const d = document.createElement('div');
    const b = document.createElement('b'); b.textContent = t.title;
    const sp = document.createElement('span'); sp.textContent = t.sub;
    d.appendChild(b); d.appendChild(sp); box.appendChild(d);
    if (c.type === 'mac' && c.confirm && c.id && c.status === 'confirm') {
      // Xavfli amal: Abdulloh «Ha» bosmaguncha bajarilmaydi
      const row = document.createElement('div'); row.className = 'tconf';
      const ask = async (yes, code) => {
        row.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        try {
          const r = await api('macConfirm', code ? { id: c.id, yes, code } : { id: c.id, yes });
          // Kalit jumla örnatilmagan: jiddiy amal ilovadan tasdiqlanmaydi — sababini körsatamiz
          if (r && r.noCode) {
            sp.textContent = (r.messages && r.messages[0] && r.messages[0].text) || r.error || 'Avval kalit jumla örnating';
            row.remove(); box.classList.remove('confirm'); return;
          }
          // Jiddiy amal: kalit jumla söraladi — şu kartaning özida kiritiladi
          if (r && r.needCode) {
            if (r.blocked) { sp.textContent = 'Köp xato — 15 daqiqadan keyin'; row.remove(); box.classList.remove('confirm'); return; }
            row.innerHTML = '';
            const inp = document.createElement('input'); inp.type = 'password'; inp.placeholder = 'Kalit jumla'; inp.className = 'tconf-code'; inp.setAttribute('aria-label', 'Kalit jumla');
            const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'yes'; ok.textContent = 'Tasdiqlaş';
            ok.onclick = () => { const v = inp.value.trim(); if (v) ask(true, v); else inp.focus(); };
            inp.onkeydown = (ev) => { if (ev.key === 'Enter') ok.click(); };
            row.appendChild(inp); row.appendChild(ok);
            if (code) toast(r.error || '🔒 Kalit jumla notöğri');
            inp.focus();
            return;
          }
          if (!r || !r.ok) throw new Error((r && r.error) || 'Tasdiq ötmadi');
          sp.textContent = yes ? 'Tasdiqlandi — bajarilmoqda' : 'Bekor qilindi';
          box.classList.remove('confirm');
          if (!yes) box.classList.add('undone');
          c.status = yes ? 'queued' : 'cancel'; if (!yes) c._undone = true; // xulosa kartasi ham bilsin
          row.remove(); haptic(yes ? 'success' : 'light');
          logQueue.push({ who: 'tool', text: 'macConfirm ' + c.id + ' → ' + (yes ? 'Abdulloh HA dedi' : 'Abdulloh YÖQ dedi') });
          flushLog();
        } catch (e) { row.querySelectorAll('button').forEach((x) => { x.disabled = false; }); toast('⚠️ ' + e.message); }
      };
      [['Ha', true], ['Yöq', false]].forEach(([tx, y]) => {
        const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = tx; bt.className = y ? 'yes' : 'no';
        bt.onclick = () => ask(y); row.appendChild(bt);
      });
      box.appendChild(row);
      box.classList.add('confirm');
    }
    if (c.undo && c.id && !box.classList.contains('confirm')) {
      const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Bekor qiliş';
      btn.onclick = async () => {
        btn.disabled = true; btn.textContent = '…';
        try {
          const r = await api('undoCard', { type: c.type, id: c.id });
          if (!r || !r.ok) throw new Error((r && r.error) || 'Bekor qilinmadi');
          box.classList.add('undone'); sp.textContent = 'Bekor qilindi'; btn.remove(); c._undone = true;
          haptic('light');
          if (holo()) { holo().action({ title: 'Bekor qilindi', text: t.title, ok: false }); }
          // Solih ham bilsin (qayta yozmasin)
          logQueue.push({ who: 'tool', text: 'undoCard ' + c.type + ' ' + c.id + ' → ' + t.title + ' bekor qilindi' });
          if (live()) { awaiting = true; send({ clientContent: { turns: [{ role: 'user', parts: [{ text: '[Abdulloh ekrandagi kartada bekor qildi: ' + t.title + '. Qayta yozma, qisqa tasdiqla.]' }] }], turnComplete: true } }); }
          flushLog();
        } catch (e) { btn.disabled = false; btn.textContent = 'Bekor qiliş'; toast('⚠️ ' + e.message); }
      };
      box.appendChild(btn);
    }
    el('talkLog').appendChild(box);
    el('talkLog').scrollTop = el('talkLog').scrollHeight;
    haptic('success');
    const waitOk = c.type === 'mac' && c.status === 'confirm';
    if (holo() && c.type !== 'task' && c.type !== 'block') holo().action({ title: c.type === 'finance' ? (c.kind === 'in' ? 'Kirim yozildi' : 'Xarajat yozildi') : waitOk ? 'Tasdiq kutilmoqda' : 'Kompyuter', text: t.title, ok: waitOk ? false : undefined });
  }

  // ---------- Suhbatdan keyin: bajarilgan amallar xulosasi (Ğoya 3) ----------
  // Suhbat yopilganda bitta karta: har amal + «Bekor» (undoCard). Amal bölmasa — karta yöq.

  function hideActSum() { const x = document.getElementById('actSum'); if (x) { if (x._mo) x._mo.disconnect(); x.remove(); } }

  function sumCss() {
    if (document.getElementById('actSumCss')) return;
    const st = document.createElement('style'); st.id = 'actSumCss';
    st.textContent = '.actsum{position:fixed;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:60;max-width:520px;margin:0 auto;background:var(--surface,#fff);color:var(--text,#001D39);border:1px solid var(--line,rgba(0,29,57,.09));border-radius:16px;box-shadow:0 12px 32px -12px rgba(0,29,57,.35);padding:12px 12px 6px;animation:actsumIn .3s cubic-bezier(.2,.9,.3,1)}' +
      '@keyframes actsumIn{from{transform:translateY(24px);opacity:0}}' +
      '.actsum header{display:flex;align-items:center;gap:8px;padding:0 2px 6px}.actsum h3{flex:1;margin:0;font-size:15px;font-weight:650}' +
      '.actsum header button{width:44px;height:44px;margin:-8px -6px -8px 0;border:0;background:none;color:var(--muted,#526578);font-size:20px;line-height:1}' +
      '.actsum ul{list-style:none;margin:0;padding:0;max-height:46vh;overflow-y:auto}' +
      '.actsum li{display:flex;align-items:center;gap:10px;padding:8px 2px;border-top:1px solid var(--sep,rgba(0,29,57,.07))}' +
      '.actsum li i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--ok,#1F7A52)}' +
      '.actsum li div{flex:1;min-width:0}.actsum li b{display:block;font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.actsum li span{display:block;font-size:12.5px;color:var(--muted,#526578)}' +
      '.actsum li button{flex:none;min-height:44px;padding:0 12px;border-radius:10px;border:1px solid var(--line-2,rgba(10,65,116,.35));background:none;color:var(--accent,#0A4174);font:600 13.5px/1 inherit}' +
      '.actsum li.undone b{text-decoration:line-through;color:var(--muted,#526578)}.actsum li.undone i{background:var(--muted,#526578)}';
    document.head.appendChild(st);
  }

  function showActSum() {
    const list = acts.slice(); acts = [];
    if (!list.length) return;
    sumCss(); hideActSum();
    const box = document.createElement('section'); box.id = 'actSum'; box.className = 'actsum'; box.setAttribute('role', 'status');
    const hd = document.createElement('header');
    const h = document.createElement('h3'); h.textContent = 'Suhbatda bajarilganlar · ' + list.length;
    const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Yopiş'); x.textContent = '×'; x.onclick = hideActSum;
    hd.appendChild(h); hd.appendChild(x); box.appendChild(hd);
    const ul = document.createElement('ul');
    list.forEach((it) => {
      const c = it.card, t = c ? cardText(c) : { title: it.title, sub: it.sub };
      const li = document.createElement('li'); li.appendChild(document.createElement('i'));
      const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = t.title;
      const sp = document.createElement('span'); sp.textContent = String(t.sub || '').split('\n')[0];
      d.appendChild(b); d.appendChild(sp); li.appendChild(d);
      if (c && c._undone) { li.classList.add('undone'); sp.textContent = 'Bekor qilindi'; }
      else if (c && c.undo && c.id && !(c.type === 'mac' && c.status === 'confirm')) {
        const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = 'Bekor';
        bt.onclick = async () => {
          bt.disabled = true; bt.textContent = '…';
          try {
            const r = await api('undoCard', { type: c.type, id: c.id });
            if (!r || !r.ok) throw new Error((r && r.error) || 'Bekor qilinmadi');
            c._undone = true; li.classList.add('undone'); sp.textContent = 'Bekor qilindi'; bt.remove();
            haptic('light');
            logQueue.push({ who: 'tool', text: 'undoCard ' + c.type + ' ' + c.id + ' → ' + t.title + ' bekor qilindi (suhbatdan keyin)' });
            flushLog();
            if (c.type === 'task' || c.type === 'block') { try { const rt = currentRoute(); if (rt === 'home') loadHome(); if (rt === 'planner') loadPlanner(); } catch (e) { /* */ } }
          } catch (e) { bt.disabled = false; bt.textContent = 'Bekor'; toast('⚠️ ' + e.message); }
        };
        li.appendChild(bt);
      }
      ul.appendChild(li);
    });
    box.appendChild(ul);
    // Pastki menyu (tabbar) körinsa — karta uning ustida turadi, menyu yopilmaydi
    const tb = document.querySelector('.tabbar');
    if (tb && !tb.classList.contains('hidden') && tb.offsetHeight) box.style.bottom = (tb.offsetHeight + 10) + 'px';
    document.body.appendChild(box);
    // Ilovadan çiqilsa (kiriş ekrani) — karta va röyxat yöqolsin
    const lg = document.getElementById('screen-login');
    if (lg && window.MutationObserver) {
      const mo = new MutationObserver(() => { if (!lg.classList.contains('hidden')) { hideActSum(); acts = []; mo.disconnect(); } });
      mo.observe(lg, { attributes: true, attributeFilter: ['class'] });
      box._mo = mo;
    }
  }

  /** Gologramma amal kartoçkasi matni: Solih nima qilganini qisqa körsatadi */
  function actionCard(name, a, ok) {
    const dt = String(a.new_date || a.date || ''), dd = /^\d{4}-\d{2}-\d{2}$/.test(dt) ? dt.slice(5).split('-').reverse().join('.') : '';
    const when = [dd, a.new_start || a.start || ''].filter(Boolean).join(' · ');
    if (!ok) return { title: 'Bajarilmadi', text: a.title || a.block || '', ok: false };
    if (name === 'add_task') return { title: 'Qöşildi', text: (a.title || '') + (when ? ' · ' + when : '') };
    if (name === 'move_task') return { title: 'Köçirildi', text: (a.title || '') + (when ? ' → ' + when : '') };
    if (name === 'set_task_status') return { title: a.status === 'Bekor' ? 'Bekor qilindi' : 'Bajarildi', text: a.title || '' };
    if (name === 'set_week_goals') return { title: 'Maqsadlar saqlandi', text: (a.goals || []).join(' · ') };
    if (name === 'change_block') return { title: 'Jadval özgardi', text: (a.block || '') + (when ? ' → ' + when : '') };
    if (name === 'remove_block') return { title: 'Jadvaldan olib taşlandi', text: a.block || '' };
    if (name === 'add_block') return { title: 'Jadvalga qöşildi', text: (a.title || '') + (a.start ? ' · ' + a.start : '') };
    return { title: 'Bajarildi', text: '' };
  }

  // ---------- Gologramma jadvali: bugun / ertaga / hafta rejasi ----------
  // Abdulloh reja yoki jadval sörasa, Solih uni yonida gologramma jadval qilib körsatadi va qöli bilan işora qiladi.

  // Kuçli sözlar özi yetarli; kuçsizlari (qanaqa, band...) faqat «bugun» kabi vaqt sözi bilan birga hisoblanadi
  const PLAN_ASK = /(reja|jadval|tartib|vazifa|i[şs]h?lar|i[şs]h?im|план|распис|дела|задач)/i;
  const PLAN_WEAK = /(nima (qil|bor)|qanaqa|qaysi|band|böş|bo'sh|у меня|что)/i;
  const WEEK_W = /(hafta|неделя|недел)/i;
  const TOMORROW_W = /(ertaga|ertangi|indinga|завтра)/i;
  const TODAY_W = /(bugun|hozir|сегодня)/i;
  const TIME_RE = /\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g;

  /** Solih gapirayotganda: savol reja haqida bölsa — jadvalni oçamiz; aytilgan vaqt qatorini yoritamiz */
  function holoTableCheck(chunk) {
    const h = holo();
    if (!h || guest) return;
    (String(chunk).match(TIME_RE) || []).forEach((t) => h.tableHi(t.replace('.', ':').padStart(5, '0')));
    if (tableShown) return;
    const ask = askText, bot = turnBot;
    const times = (bot.match(TIME_RE) || []).length;
    const askPlan = PLAN_ASK.test(ask) || WEEK_W.test(ask) || TOMORROW_W.test(ask) || (TODAY_W.test(ask) && PLAN_WEAK.test(ask));
    const botPlan = times >= 2;
    if (!askPlan && !botPlan) { if (ask.trim() && !times && talkMode !== 'weekly') h.table(null); return; } // boşqa mavzu — jadval yopiladi
    const period = (t) => (WEEK_W.test(t) ? 'week' : TOMORROW_W.test(t) ? 'tomorrow' : TODAY_W.test(t) ? 'today' : '');
    const p = period(ask) || period(bot) || 'today';
    holoTable(p === 'week' ? 'week' : 'day', ymd(today(p === 'tomorrow' ? 1 : 0)));
  }

  /** Jadval ma'lumotini olib gologrammaga beramiz. kind: 'day' | 'week' */
  async function holoTable(kind, from) {
    const h = holo();
    if (!h || guest) return;
    tableShown = true;
    try {
      const r = await api('days', { from: from, count: kind === 'week' ? 7 : 1 });
      const days = r.days || [];
      if (!days.length || !el('talk') || el('talk').classList.contains('hidden')) return;
      const clean = (t) => String(t || '').replace(/^(✅|✖️)\s*/, '');
      if (kind === 'week') {
        h.table({ title: 'Haftalik reja', sub: days[0].label + ' — ' + days[days.length - 1].label, week: true,
          rows: days.map((d) => {
            const tasks = d.items.filter((x) => x.kind === 'task' && x.group !== 'prayer' && x.status !== 'Bekor');
            const blocks = d.items.filter((x) => x.kind === 'block');
            return { time: d.weekday + ' ' + Number(d.date.slice(8)), title: tasks.length ? tasks.slice(0, 2).map((x) => clean(x.title)).join(', ') + (tasks.length > 2 ? ' +' + (tasks.length - 2) : '') : (blocks.length ? blocks.map((x) => x.title).slice(0, 2).join(', ') : 'Böş kun'), note: tasks.length ? tasks.length + ' ta' : '', block: !tasks.length };
          }) });
      } else {
        const d = days[0];
        h.table({ title: d.label, sub: d.weekday, isToday: d.date === ymd(today(0)),
          rows: d.items.filter((x) => x.status !== 'Bekor').map((x) => ({ time: x.start, end: x.end, title: clean(x.title), block: x.kind === 'block' || x.group === 'prayer', done: x.status === 'Bajarildi' })) }); // namoz — kun tartibining qismi (xira qator)
      }
      // Jadval kelguncha Solih aytib ulgurgan vaqtlar — tartib bilan birma-bir yoritamiz
      (turnBot.match(TIME_RE) || []).slice(-4).forEach((t, i) => setTimeout(() => h.tableHi(t.replace('.', ':').padStart(5, '0')), 100 + i * 1400));
    } catch (e) { tableShown = false; }
  }

  // ---------- Ovozni çaliş (24 kHz) ----------

  function play(b64) {
    const bin = atob(b64);
    const n = bin.length >> 1;
    const buf = ctx.createBuffer(1, n, OUT_RATE);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
      if (v >= 32768) v -= 65536;
      ch[i] = v / 32768;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(analyser || ctx.destination);
    const at = Math.max(ctx.currentTime + 0.03, nextTime);
    src.start(at);
    nextTime = at + buf.duration;
    sources.push(src);
    setState('speaking', 'Solih gapiryapti');
    src.onended = () => {
      sources = sources.filter((x) => x !== src);
      if (!sources.length && ws && el('talk').dataset.state === 'speaking') idleState();
    };
  }

  function stopPlayback() {
    sources.forEach((s) => { s.onended = null; try { s.stop(); } catch (e) { /* */ } });
    sources = []; nextTime = 0;
  }

  // ---------- Mikrofon (16 kHz) ----------

  let micStream = null; // ilova oçiq turganda saqlanadigan mikrofon oqimi

  async function startMic() {
    if (mic) return;
    try {
      // Oldingi ruxsat hali tirik bölsa — qayta sörämaymiz
      const alive = micStream && micStream.getAudioTracks().some((t) => t.readyState === 'live');
      if (!alive) micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      const stream = micStream;
      stream.getAudioTracks().forEach((t) => { t.enabled = true; });
      if (closing) { stream.getAudioTracks().forEach((t) => { t.enabled = false; }); return; }
      const src = ctx.createMediaStreamSource(stream);
      const sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
      let node;
      if (ctx.audioWorklet) {
        if (!workletUrl) {
          workletUrl = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
          await ctx.audioWorklet.addModule(workletUrl);
        }
        node = new AudioWorkletNode(ctx, 'pcm-cap');
        node.port.onmessage = (e) => onSamples(e.data);
      } else {
        node = ctx.createScriptProcessor(4096, 1, 1);
        node.onaudioprocess = (e) => onSamples(e.inputBuffer.getChannelData(0).slice(0));
      }
      src.connect(node); node.connect(sink);
      mic = { stream: stream, src: src, node: node, sink: sink };
      pending = []; resPos = 0;
      if (ws && ready && el('talk').dataset.state === 'muted') idleState();
    } catch (e) {
      bubble('sys', 'Mikrofonga ruxsat yöq. Sozlamalar → Safari (yoki Telegram) → Mikrofon. Hozirça yozib gaplaşing.');
      if (ws && ready) setState('muted', 'Mikrofon öçiq');
    }
  }

  // ---------- Kamera (Solih körsin) ----------
  // Abdulloh qarori (2026-12-23): kamera DOIM öçiq, faqat tugma bosilganda yoqiladi. Kadr faqat gapirganda (doira bosilganda)
  // yoki yozma xabar bilan ketadi. Tugma qayta bosilsa, suhbat yopilsa yoki ilova fonga ketsa — kamera töliq öçadi (chiroği ham).
  const CAM_MAX = 768;        // kadrning uzun tomoni, piksel
  const CAM_EVERY_MS = 1000;  // Gemini sekundiga köpi bilan 1 ta kadr qabul qiladi
  let camStream = null, camTimer = null, camBusy = false, camFacing = 'user', camLast = 0, camCanvas = null;

  async function camOn() {
    if (camStream || camBusy) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('⚠️ Bu qurilmada kamera yöq'); return; }
    camBusy = true;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: camFacing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) {
      camBusy = false;
      camOff();
      toast(e.name === 'NotFoundError' ? '⚠️ Kamera topilmadi'
        : e.name === 'NotReadableError' ? '⚠️ Kamerani boşqa dastur işlatyapti'
        : '⚠️ Kameraga ruxsat yöq. Sozlamalar → Safari (yoki Telegram) → Kamera');
      return;
    }
    camBusy = false;
    if (closing || el('talk').classList.contains('hidden')) { stream.getTracks().forEach((t) => t.stop()); return; }
    camStream = stream;
    stream.getVideoTracks().forEach((t) => { t.onended = () => { if (camStream === stream) camOff(); }; }); // qöngiroq kelsa, tizim kamerani olib qöyadi
    const v = el('talkCam');
    v.srcObject = stream;
    v.classList.toggle('mirror', camFacing === 'user');
    v.play().catch(() => {});
    el('talk').classList.add('cam-on');
    camButton(true);
    faceList(); showFaces();
    v.onloadeddata = faceTick; // birinçi kadrdayoq qidiramiz: «Bu kim?» darhol söralişi mumkin
    faceTimer = setInterval(faceTick, FACE_EVERY_MS);
    if (started) startCamLoop();
    // Bitta kamera bölsa (Mac) almaştiriş tugmasi kerak emas
    navigator.mediaDevices.enumerateDevices().then((d) => { el('talkCamFlip').hidden = d.filter((x) => x.kind === 'videoinput').length < 2; }).catch(() => {});
    // iPhone kamera yonganda ovozni töxtatib yoki mikrofonni uzib qöyişi mumkin
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    if (mic && !mic.stream.getAudioTracks().some((t) => t.readyState === 'live')) { stopMic(); startMic(); }
  }

  function camOff(flip) {
    stopCamLoop();
    clearInterval(faceTimer); faceTimer = null;
    faces = []; facesAt = 0; faceBusy = false; // ketayotgan taniş endi eski: kamera yonsa, yangisi boşlanadi
    if (faceSaving) { faceSaveEnd(); toast(flip ? '⚠️ Kamera almaşdi, saqlanmadi. Qaytadan «Eslat»ni bosing' : '⚠️ Kamera öçdi, saqlanmadi'); }
    if (camStream) { const st = camStream; camStream = null; st.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* */ } }); }
    const v = el('talkCam');
    try { v.pause(); } catch (e) { /* */ }
    v.srcObject = null;
    el('talk').classList.remove('cam-on', 'face-open');
    camButton(false);
    if (window.Faces && !flip) Faces.free(); // iPhone xotirasi boşasin
  }

  function camButton(on) {
    const b = el('talkCamBtn');
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Kamerani öçiriş' : 'Kamerani yoqiş (Solih körsin)');
  }

  /** Oldi ↔ orqa kamera */
  async function camFlip() {
    if (!camStream || camBusy) return;
    camFacing = camFacing === 'user' ? 'environment' : 'user';
    camOff(true);
    await camOn();
  }

  /** Bitta kadrni Gemini'ga yuboradi (JPEG). Yuborilgan bölsa — true */
  function sendFrame() {
    const v = el('talkCam');
    const now = Date.now();
    if (!camStream || !live() || !v.videoWidth || now - camLast < CAM_EVERY_MS - 50) return false;
    const k = Math.min(1, CAM_MAX / Math.max(v.videoWidth, v.videoHeight));
    if (!camCanvas) camCanvas = document.createElement('canvas');
    camCanvas.width = Math.round(v.videoWidth * k);
    camCanvas.height = Math.round(v.videoHeight * k);
    const g = camCanvas.getContext('2d');
    g.drawImage(v, 0, 0, camCanvas.width, camCanvas.height);
    if (now - facesAt < FACE_FRESH_MS) labelFaces(g, k);
    const data = camCanvas.toDataURL('image/jpeg', 0.7).split(',')[1];
    if (!data) return false;
    camLast = now;
    return send({ realtimeInput: { video: { data: data, mimeType: 'image/jpeg' } } });
  }

  function startCamLoop() { if (camStream && !camTimer) camTimer = setInterval(sendFrame, CAM_EVERY_MS); }
  function stopCamLoop() { clearInterval(camTimer); camTimer = null; }

  // ---------- Yaqinlarni taniş (face.js) ----------
  // Abdulloh qarori (2026-12-23): Solih yaqinlarni ismi bilan bilsin. Taniş shu qurilmaning özida bajariladi; faqat «Eslat» bilan,
  // odamning roziligi bilan qöşilganlar taniladi. Solihga ism kadr ustidagi yorliq bölib boradi — alohida xabar yuborilmaydi, gapi bölinmaydi.
  const FACE_EVERY_MS = 3000;
  const FACE_FRESH_MS = 6000;  // bundan eski natija bilan yorliq qöyilmaydi
  let faceTimer = null, faceBusy = false, faceSaving = false, faces = [], facesAt = 0;

  async function faceTick() {
    const st = camStream;
    if (faceBusy || faceSaving || !st || !window.Faces || !Faces.names().length || !el('talkCam').videoWidth) return;
    faceBusy = true;
    let found = null;
    try { found = await Faces.recognize(el('talkCam')); } catch (e) { /* yuklanmadi — keyingi safar yana urinamiz */ }
    if (camStream !== st) return; // kamera öçgan yoki almaşgan: natija eski, faceBusy'ni camOff boşatgan
    faceBusy = false;
    if (found) { faces = found; facesAt = Date.now(); showFaces(); }
  }

  /** Kamera oynasi tagidagi yozuv: kim tanilgani */
  function showFaces() {
    const names = faces.map((f) => f.name);
    el('talkCamTag').textContent = names.length ? names.join(', ') : 'Gapirganda köradi';
    el('talk').classList.toggle('face-known', !!names.length);
  }

  /** Kadrda tanilgan odam yuzi ustiga ismini yozadi */
  function labelFaces(g, k) {
    g.font = '600 22px -apple-system, system-ui, sans-serif';
    g.textBaseline = 'middle';
    faces.forEach((f) => {
      const w = g.measureText(f.name).width + 16;
      const x = Math.max(0, Math.min(f.box.x * k, g.canvas.width - w));
      const y = Math.max(0, f.box.y * k - 34);
      g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x, y, w, 30);
      g.fillStyle = '#fff'; g.fillText(f.name, x + 8, y + 16);
    });
  }

  function faceList() {
    const box = el('talkFaceList');
    box.innerHTML = '';
    (window.Faces ? Faces.names() : []).forEach((n) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'talk-face-chip'; b.textContent = n + ' ×';
      b.setAttribute('aria-label', n + 'ni öçiriş');
      b.onclick = () => { Faces.remove(n); faces = faces.filter((f) => f.name !== n); faceList(); showFaces(); toast(n + ' öçirildi: yuz izi ham yöq'); };
      box.appendChild(b);
    });
  }

  async function faceEnroll(e) {
    e.preventDefault();
    const name = el('talkFaceName').value.trim();
    if (!name) { toast('⚠️ Ismni yozing'); return; }
    if (!el('talkFaceOk').checked) { toast('⚠️ Avval şu odamdan rozilik oling va belgilang'); return; }
    if (!camStream || !window.Faces) { toast('⚠️ Avval kamerani yoqing'); return; }
    if (faceSaving) { toast('Hozir saqlanyapti, biroz kuting'); return; }
    const b = el('talkFaceSave');
    const st = camStream;
    const on = () => camStream === st;
    let fail = null;
    faceSaving = true;
    b.disabled = true; b.textContent = Faces.loaded() ? 'Kameraga qarab turing…' : 'Yuklanyapti (birinçi marta ~8 MB)…';
    try { await Faces.enroll(el('talkCam'), name, () => { b.textContent = 'Kameraga qarab turing…'; }, on); } catch (err) { fail = err; }
    if (!on()) return; // kamera öçgan yoki almaşgan: xabar va tugma camOff'da
    faceSaveEnd();
    if (fail) { toast('⚠️ ' + (fail.offline ? 'Yuz taniş yuklanmadi, internetni tekşiring' : fail.message)); return; }
    haptic('success');
    toast('✅ ' + name + ' eslab qolindi');
    el('talkFaceName').value = ''; el('talkFaceOk').checked = false;
    el('talk').classList.remove('face-open');
    faceList();
    faceTick(); // ismi darhol körinsin
  }

  function faceSaveEnd() {
    const b = el('talkFaceSave');
    faceSaving = false;
    b.disabled = false; b.textContent = 'Eslat';
  }

  // ---------- Solih ovoz bilan (2027-01-01) ----------
  // Abdulloh: «odamni körsatib, ismini aytdim, qayta kirganimda tanimayapti». Sabab: «Bu Ali» faqat şu suhbatda turardi, yuz izi
  // saqlanmasdi, Solih esa «Eslat» tugmasini aytmasdi. Endi Solih odamning roziligini söraydi va özi saqlaydi (remember_face),
  // «bu kim?» deyilsa taxmin qilmay telefondan söraydi (who_is_here). Ikkalasi ham şu qurilmada bajariladi: yuz izi serverga ham,
  // Google'ga ham ketmaydi, Solihga faqat ism va natija matni boradi.
  const ENROLL_MS = 45000;   // birinçi marta ~8 MB yuklanadi; undan uzoq bölsa — Solih kutib qolmasin
  const WHO_MS = 15000;

  function inTime(p, ms, why) {
    let tm = null;
    return Promise.race([p, new Promise((res, rej) => { tm = setTimeout(() => rej(new Error(why)), ms); })]).finally(() => clearTimeout(tm));
  }

  async function voiceEnroll(a) {
    const name = String(a.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) return 'Saqlanmadi: ism aytilmadi. Ismini söra.';
    if (a.consent !== true) return 'Saqlanmadi: ' + name + ' rozi ekani aytilmadi. Avval söra: «Keyingi safar ham taniy olişim uçun yuzingizni eslab qolaymi?» Rozi bölsa, consent true bilan qayta çaqir.';
    if (!camStream || !window.Faces) return 'Saqlanmadi: kamera öçiq. Kamerani yoqib, ' + name + ' kameraga qarab tursin — keyin qayta çaqir.';
    if (faceSaving) return 'Saqlanmadi: hozir boşqa yuz saqlanyapti. Biroz kutib qayta urin.';
    const st = camStream, b = el('talkFaceSave');
    let alive = true, fail = null;
    const on = () => alive && camStream === st;
    faceSaving = true;
    b.disabled = true; b.textContent = Faces.loaded() ? 'Kameraga qarab turing…' : 'Yuklanyapti (birinçi marta ~8 MB)…';
    toast('📷 ' + name + ': kameraga qarab turing');
    try { await inTime(Faces.enroll(el('talkCam'), name, () => { b.textContent = 'Kameraga qarab turing…'; }, on), ENROLL_MS, 'Juda uzoq çözildi, yana bir marta urinib köring'); } catch (e) { fail = e; }
    alive = false; // vaqt tugagan bölsa — orqada davom etayotgan eslatiş endi saqlamaydi
    if (camStream !== st) return 'Saqlanmadi: kamera öçdi yoki almaşdi. Kamerani yoqib, qayta urin.'; // xabar va tugma camOff'da
    faceSaveEnd();
    if (fail) {
      const why = fail.offline ? 'yuz taniş dasturi yuklanmadi, internetni tekşirish kerak' : /bitta odam/.test(fail.message) ? 'kadrda bir neça yuz bor. Kamerada faqat ' + name + ' qolsin (masalan orqa kamerani yoqing), keyin qayta çaqir' : fail.message;
      toast('⚠️ ' + (fail.offline ? 'Yuz taniş yuklanmadi' : fail.message));
      return 'Saqlanmadi: ' + why + '.';
    }
    haptic('success');
    toast('✅ ' + name + ' eslab qolindi');
    faceList();
    faceTick(); // ismi darhol körinsin
    return 'Saqlandi: ' + name + 'ning yuzi şu qurilmada eslab qolindi. Keyingi suhbatlarda kamera yoqilsa, telefon uni özi taniydi. Boşqa telefon yoki kompyuterda alohida eslatiş kerak.';
  }

  async function whoIsHere() {
    if (!camStream) return 'Kamera öçiq: hozir hech kimni körmayapman. Kimnidir taniş kerak bölsa, kamerani yoqişni söra.';
    const known = window.Faces ? Faces.names() : [];
    if (!known.length) return 'Bu qurilmada hali hech kim eslab qolinmagan, şuning uçun odamni ismi bilan taniy olmayman. Taniştirsa, roziligini söra va remember_face çaqir.';
    const st = camStream;
    // Qulf yopiq bölsa — eslab qolinganlar röyxati aytilmaydi, faqat kadrdagilar
    const knownTxt = sessLocked ? ' (bu qurilmada ' + known.length + ' kişi eslab qolingan)' : ' (bu qurilmada eslab qolinganlar: ' + known.join(', ') + ')';
    const t0 = Date.now();
    while (faceBusy && camStream === st && Date.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 200)); // fondagi tekşiruv tugasin
    let list = Date.now() - facesAt < 2500 ? faces : null;
    if (!list) {
      try { list = await inTime(Faces.recognize(el('talkCam')), WHO_MS, 'juda uzoq çözildi'); } catch (e) { return camStream === st ? 'Tekşirib bölmadi: ' + (e.offline ? 'yuz taniş dasturi yuklanmadi' : e.message) + '.' : 'Kamera öçdi, tekşirib bölmadi.'; }
      if (camStream !== st) return 'Kamera öçdi, tekşirib bölmadi.';
      faces = list; facesAt = Date.now(); showFaces();
    }
    const names = list.map((f) => f.name);
    const total = typeof list.total === 'number' ? Math.max(list.total, names.length) : names.length;
    if (!total) return 'Kadrda yuz körinmayapti: odam kameraga töğri, yorug\'roq joyda qarasin' + knownTxt + '.';
    if (!names.length) return 'Kadrda ' + total + ' ta yuz bor, lekin hech biri eslab qolinganlarga öxşamadi' + knownTxt + '. Kimligini taxmin qilma: söra. Agar eslab qolingan odam bölsa, yuzini yaqinroq va yorug\'da töğri qaratsin yoki roziligi bilan remember_face çaqirib qayta eslab qol.';
    return 'Kadrda: ' + names.join(', ') + (total > names.length ? ' va yana ' + (total - names.length) + ' ta notaniş odam' : '') + '.';
  }

  const LOCAL_TOOLS = { remember_face: voiceEnroll, who_is_here: whoIsHere };

  /** Telefonda bajariladigan qurol: natija Solihga, ism va natija matni xotiraga (keyingi suhbat ham bilsin; yuz izi emas) */
  async function runLocal(fc) {
    let result;
    try { result = String(await LOCAL_TOOLS[fc.name](fc.args || {})); } catch (e) { result = 'XATO: ' + e.message; }
    logQueue.push({ who: 'tool', text: fc.name + ' ' + JSON.stringify(fc.args || {}) + ' → ' + result.slice(0, 160) });
    if (fc.name === 'remember_face' && /^Saqlandi/.test(result)) {
      doneAt = Date.now();
      if (holo()) holo().action({ title: 'Eslab qolindi', text: String((fc.args && fc.args.name) || '') });
    }
    return { id: fc.id, name: fc.name, response: { result: result } };
  }

  function stopMic() {
    if (!mic) return;
    try {
      // Treklarni töxtatmaymiz (aks holda iPhone keyingi safar yana ruxsat söraydi) — faqat öçirib qöyamiz
      mic.stream.getAudioTracks().forEach((t) => { t.enabled = false; });
      mic.src.disconnect(); mic.node.disconnect(); mic.sink.disconnect();
    } catch (e) { /* */ }
    mic = null;
    el('talkOrb').style.setProperty('--lvl', 0);
  }

  /** 48 kHz → 16 kHz (örtaça). Faqat doira bosilganda yozamiz — qolgan payt mikrofon "jim" */
  function onSamples(input) {
    if (!capturing) { resPos = 0; return; }
    let sum = 0;
    for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
    if (holding) {
      const lv = Math.min(1, Math.sqrt(sum / input.length) * 6);
      el('talkOrb').style.setProperty('--lvl', lv.toFixed(2));
      if (holo()) holo().micLevel(lv);
    }
    const ratio = ctx.sampleRate / IN_RATE;
    let pos = resPos;
    while (pos + ratio <= input.length) {
      const a = Math.floor(pos), b = Math.floor(pos + ratio);
      let s = 0;
      for (let i = a; i < b; i++) s += input[i];
      pending.push(s / Math.max(1, b - a));
      pos += ratio;
    }
    resPos = pos - input.length;
    if (started && pending.length >= 1600) flushMic(); // ~100 ms
  }

  function flushMic() {
    if (!pending.length) return;
    const bytes = new Uint8Array(pending.length * 2);
    for (let i = 0; i < pending.length; i++) {
      const v = Math.max(-1, Math.min(1, pending[i]));
      const x = v < 0 ? v * 32768 : v * 32767;
      bytes[2 * i] = x & 255; bytes[2 * i + 1] = (x >> 8) & 255;
    }
    pending = [];
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    const data = btoa(s);
    if (utt) { utt.chunks.push(data); if (utt.chunks.length > UTT_MAX) utt.chunks.shift(); }
    if (live()) sendAudio(data);
  }

  function sendAudio(data) { send({ realtimeInput: { audio: { data: data, mimeType: 'audio/pcm;rate=16000' } } }); }

  // ---------- Ulaş ----------

  function init() {
    ['talkBtn', 'talkBtn2'].forEach((id) => { const b = el(id); if (b) b.onclick = open; });
    el('talkClose').onclick = close;
    el('talkCamBtn').onclick = () => { haptic('light'); if (camStream) camOff(); else camOn(); };
    el('talkCamFlip').onclick = camFlip;
    el('talkFaceToggle').onclick = () => { faceList(); el('talk').classList.toggle('face-open'); };
    el('talkFace').onsubmit = faceEnroll;
    const orb = el('talkOrb');
    orb.setAttribute('aria-label', 'Bosib turib gapiring');
    orb.addEventListener('pointerdown', onPress);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => orb.addEventListener(ev, onRelease));
    orb.addEventListener('contextmenu', (e) => e.preventDefault());
    el('talkForm').onsubmit = sendText;
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el('talk').classList.contains('hidden')) close(); });
    // Ilova fonga ketsa (ekran qulflansa) — suhbatni yopamiz, mikrofon yonib qolmasin
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && !el('talk').classList.contains('hidden')) close(); });
  }
  init();

  // ---------- «Hey Siri, Solih» va Action tugmasi: havola bilan ilovani oçib, Solihni çaqiriş ----------
  // Shortcuts «URL oçiş»: .../planner/?solih=1  (yoki #solih). Manzil app.js'da #home ga almaştirilgani uçun navigatsiya yozuvidan ham öqiymiz.
  (function summon() {
    let want = false;
    try {
      const nav = performance.getEntriesByType('navigation')[0];
      const u = (nav && nav.name) || location.href;
      want = /[?&]solih=1\b/.test(u) || /#solih\b/.test(u) || /[?&]solih=1\b/.test(location.search) || /#solih\b/.test(location.hash);
    } catch (e) { /* */ }
    if (!want) return;
    try { // havola qayta-qayta ketma-ket oçilmasin: manzilni tozalaymiz
      const q = new URLSearchParams(location.search); q.delete('solih');
      const rest = q.toString();
      history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + (/#solih/.test(location.hash) ? '' : location.hash));
    } catch (e) { /* */ }
    let tries = 0;
    const go = () => {
      // Kiriş oynasi (login) turgan bölsa — kiriş tugaguça kutamiz
      const loggedIn = !!(window.getToken && getToken()) || (typeof IN_TELEGRAM !== 'undefined' && IN_TELEGRAM);
      if (!loggedIn) { if (++tries < 40) setTimeout(go, 500); return; }
      if (!el('talk').classList.contains('hidden')) return;
      open();
      // iPhone ovozni teginişsiz yoqmaydi: Siri/Shortcut ovoz bermagan bölsa, birinçi teginiş uni yoqadi
      const h = el('talkHint');
      const prev = h.textContent;
      h.textContent = 'Ovoz çiqmasa — ekranga bir marta bosing';
      const unlock = () => {
        try { if (ctx && ctx.state !== 'running') ctx.resume(); const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) { /* */ }
        h.textContent = prev;
        el('talk').removeEventListener('pointerdown', unlock, true);
      };
      el('talk').addEventListener('pointerdown', unlock, true);
    };
    setTimeout(go, 900);
  })();
})();

// ---------- Eslatma kartasi (3-bosqiç): bildiriş bosilganda yoki ilova oçiq turganda ----------
// Karta: vazifa nomi va vaqti, tugmalar (Bajarildi / 15 daq keyin / Esimda / Köçiriş).
// Abdulloh qarori: ovozli eslatma kerak emas — qisqa signal yetarli, telefon ovozsiz bölsa — vibratsiya.
// Ilova yopiq bölsa buni iPhone bildirişi özi qiladi (tovuş yoki titraş); ilova oçiq bölsa — "ding-dong" + karta.
(function () {
  let ctx = null;          // ovoz konteksti (birinçi teginişda yoqiladi)
  let card = null;         // karta elementi
  let current = null;      // körsatilayotgan eslatma

  // ---------- Ovoz ----------

  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  // Har teginişda ovoz konteksti "uyğoq" tursin — keyingi eslatma özi gapira olsin
  document.addEventListener('pointerdown', unlock, { passive: true });

  const canPlay = () => !!ctx && ctx.state === 'running';

  /** Qisqa "ding-dong" signali */
  function chime() {
    if (!canPlay()) return;
    [[880, 0], [660, 0.18]].forEach(([f, t]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.35);
      o.connect(g); g.connect(ctx.destination);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.4);
    });
  }

  /** Vibratsiya (Android'da işlaydi; iPhone'da veb-ilovalarga ruxsat yöq — u yerda bildirişning öz titraşi) */
  function vibrate() { try { if (navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 400]); } catch (e) { /* */ } }

  // ---------- Karta ----------

  function style() {
    if (document.getElementById('rcardStyle')) return;
    const s = document.createElement('style');
    s.id = 'rcardStyle';
    s.textContent = [
      '.rcard{position:fixed;inset:0;z-index:30;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,10,25,.55);animation:fade .2s;padding:16px 14px calc(16px + env(safe-area-inset-bottom))}',
      '.rcard-box{width:100%;max-width:460px;background:var(--surface-2,#12263f);border:1px solid var(--line,#24405f);border-radius:22px;padding:18px 16px 14px;color:var(--text,#fff);box-shadow:0 20px 60px rgba(0,0,0,.45)}',
      '.rcard-head{font-size:13px;font-weight:700;letter-spacing:.3px;color:var(--c6,#7bbde8);text-transform:uppercase}',
      '.rcard-box.imp .rcard-head{color:#B42318}',
      '.rcard-title{font-size:21px;font-weight:700;margin:6px 0 2px;line-height:1.25}',
      '.rcard-when{font-size:15px;color:var(--c5,#a9c6e3)}',
      '.rcard-hint{min-height:18px;font-size:13px;color:var(--c5,#a9c6e3);margin:8px 0 2px}',
      '.rcard-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}',
      '.rcard-btns button{padding:13px 10px;border-radius:14px;border:1px solid var(--line-2,#2f5277);background:var(--surface,#0d1d31);color:var(--text,#fff);font-size:15px;font-weight:600}',
      '.rcard-btns button.main{background:var(--c6,#4f9bd6);border-color:transparent;color:var(--c1,#fff)}',
      '.rcard-btns button.wide{grid-column:1/-1}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function hint(t) { const h = card && card.querySelector('.rcard-hint'); if (h) h.textContent = t; }

  function closeCard() { if (card) { card.remove(); card = null; current = null; } }

  async function act(op) {
    if (!current) return;
    const id = current.id;
    hint('…');
    try {
      const r = await api('remind', { id: id, op: op });
      toast(r.ok ? r.text : '⚠️ ' + (r.error || 'Xato'));
      if (r.ok && typeof haptic === 'function') haptic('success');
    } catch (e) { toast('⚠️ ' + e.message); }
    closeCard();
    try { if ((op === 'done' || op === 'mini') && typeof currentRoute === 'function') { const rt = currentRoute(); if (rt === 'home') loadHome(); if (rt === 'planner') loadPlanner(); } } catch (e) { /* */ }
  }

  function render(info) {
    style();
    closeCard();
    current = info;
    card = document.createElement('div');
    card.className = 'rcard';
    card.innerHTML = '<div class="rcard-box"><div class="rcard-head"></div><div class="rcard-title"></div><div class="rcard-when"></div><div class="rcard-hint"></div><div class="rcard-btns"></div></div>';
    const box = card.firstChild;
    if (info.important) box.classList.add('imp');
    box.querySelector('.rcard-head').textContent = info.started ? '▶️ Vaqti keldi' : (info.important ? '❗ Muhim eslatma' : '⏰ Eslatma');
    box.querySelector('.rcard-title').textContent = info.title;
    box.querySelector('.rcard-when').textContent = '🕒 ' + info.when;
    const btns = box.querySelector('.rcard-btns');
    const mk = (text, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (cls) b.className = cls; b.onclick = fn; btns.appendChild(b); };
    if (info.started) {
      mk('✅ Bajarildi', () => act('done'), 'main');
      mk('⏳ 15 daq keyin', () => act('snooze'));
    } else {
      mk('👍 Esimda', () => act('ok'), 'main');
      mk('✅ Bajarildi', () => act('done'));
    }
    // Odatning kiçik varianti (masalan «1 varoq öqiş») — seriya uzilmaydi
    if (info.miniText) mk('🌱 Kiçigini qildim: ' + info.miniText, () => act('mini'), 'wide');
    mk('↪️ Köçiriş', () => { act('ok'); location.hash = '#planner'; });
    mk('Yopiş', closeCard, info.miniText ? '' : 'wide'); // kiçik variant bölsa Köçiriş bilan bir qatorda
    card.onclick = (e) => { if (e.target === card) closeCard(); };
    document.body.appendChild(card);
  }

  /** Eslatmani körsatiş: ma'lumotni serverdan olamiz, qisqa signal + vibratsiya */
  async function show(id) {
    if (!id) return;
    try {
      const r = await api('remind', { id: id, op: 'info' });
      if (!r.ok) { toast('⚠️ ' + r.error); return; }
      if (r.info.status === 'Bajarildi' || r.info.status === 'Bekor') return;
      render(r.info);
      vibrate();
      chime(); // ilova oçiq va ekranga tegilgan bölsa — qisqa signal
    } catch (e) { /* tarmoq yöq — bildirişning özi yetarli */ }
  }

  // 1) Bildiriş bosilib ilova oçildi: ?eslatma=<id>
  function fromUrl() {
    const q = new URLSearchParams(location.search);
    const id = q.get('eslatma');
    if (!id) return;
    q.delete('eslatma');
    const rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    setTimeout(() => show(id), 600); // ilova yuklanib olsin (api tayyor bölsin)
  }

  // 2) Ilova oçiq turganda eslatma keldi (service worker xabari)
  if (navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      const d = e.data || {};
      if (d.type === 'eslatma' && d.id) show(d.id);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fromUrl); else fromUrl();
})();

// ---------- Ertangi reja (har kuni 22:00 eslatmasi) va ertalabki tekşiriş ----------
// Bildiriş bosilsa (?reja=ertaga) ertangi vazifalar röyxati oçiladi: vazifani bosib tahrirlaş, yangisini qöşiş,
// Solih bilan gaplaşiş va «✅ Reja tayyor» (eslatmalar töxtaydi). Tahrirlaş paytida pastda «🗓 Ertangi reja» tugmasi turadi.
(function () {
  // mode: 'ertaga' — keçqurun ertangi kunni rejalaş; 'bugun' — ertalab (keça reja qilinmagan bölsa) bugungi kunni körib çiqiş
  let sheet = null, pill = null, day = null, mode = 'ertaga';
  const pad = (n) => String(n).padStart(2, '0');
  const dayYmd = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const label = () => (mode === 'bugun' ? '🗓 Bugungi reja' : '🗓 Ertangi reja');
  const WD = ['Yakşanba', 'Duşanba', 'Seşanba', 'Çorşanba', 'Payşanba', 'Juma', 'Şanba'];

  function style() {
    if (document.getElementById('rplanStyle')) return;
    const s = document.createElement('style');
    s.id = 'rplanStyle';
    s.textContent = [
      '.rplan{position:fixed;inset:0;z-index:40;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,10,25,.55);animation:fade .2s}',
      '.rplan-box{width:100%;max-width:520px;max-height:86vh;overflow:auto;background:var(--c1,#081627);border:1px solid var(--line,#24405f);border-radius:22px 22px 0 0;padding:18px 16px calc(16px + env(safe-area-inset-bottom));color:var(--text,#fff)}',
      '.rplan-head{font-size:13px;font-weight:700;color:var(--c6,#7bbde8);text-transform:uppercase;letter-spacing:.3px}',
      '.rplan-title{font-size:21px;font-weight:700;margin:4px 0 12px}',
      '.rplan-item{display:flex;gap:10px;align-items:center;width:100%;text-align:left;padding:11px 12px;margin-bottom:7px;border-radius:14px;border:1px solid var(--line-2,#2f5277);background:var(--surface,#0d1d31);color:var(--text,#fff);font-size:15px}',
      '.rplan-row{display:flex;gap:7px;align-items:stretch;margin-bottom:7px}',
      '.rplan-row .rplan-item{margin-bottom:0;flex:1;min-width:0}',
      '.rplan-time{width:92px;flex:none;border-radius:14px;border:1px solid var(--line-2,#2f5277);background:var(--surface,#0d1d31);color:var(--text,#fff);font-size:15px;padding:0 6px;color-scheme:dark}',
      '.rplan-item b{min-width:96px;font-weight:600;color:var(--c6,#7bbde8)}',
      '.rplan-item.block{opacity:.55;border-style:dashed}',
      '.rplan-item.done{opacity:.6;text-decoration:line-through}',
      '.rplan-empty{padding:14px 4px;color:var(--c5,#a9c6e3)}',
      '.rplan-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}',
      '.rplan-btns button{padding:13px 10px;border-radius:14px;border:1px solid var(--line-2,#2f5277);background:var(--surface,#0d1d31);color:var(--text,#fff);font-size:15px;font-weight:600}',
      '.rplan-btns button.main{grid-column:1/-1;background:var(--c6,#4f9bd6);border-color:transparent;color:var(--c1,#fff)}',
      'button.rplan-pill.rplan-pill{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));z-index:31;min-height:44px;padding:12px 18px;border-radius:999px;border:0;background:var(--c6,#4f9bd6);color:var(--c1,#fff);font-size:15px;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.4)}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function hideSheet() { if (sheet) { sheet.remove(); sheet = null; } }
  function hidePill() { if (pill) { pill.remove(); pill = null; } }

  /** Tahrirlaşga ketganda — qaytiş uçun pastda tugma */
  function showPill() {
    style();
    if (pill) return;
    pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'rplan-pill';
    pill.textContent = label();
    pill.onclick = () => open();
    document.body.appendChild(pill);
  }

  function away(fn) { hideSheet(); showPill(); try { fn(); } catch (e) { toast('⚠️ ' + e.message); } }

  function render() {
    style();
    hideSheet();
    const d = new Date(day.date + 'T00:00:00');
    sheet = document.createElement('div');
    sheet.className = 'rplan';
    sheet.innerHTML = '<div class="rplan-box"><div class="rplan-head"></div><div class="rplan-title"></div><div class="rplan-list"></div><div class="rplan-btns"></div></div>';
    const box = sheet.firstChild;
    box.querySelector('.rplan-head').textContent = label();
    box.querySelector('.rplan-title').textContent = WD[d.getDay()] + ', ' + d.getDate() + '-' + ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'][d.getMonth()];
    const list = box.querySelector('.rplan-list');
    const items = (day.items || []).filter((x) => x.status !== 'Bekor').sort((a, b) => String(a.start).localeCompare(String(b.start)));
    if (!items.some((x) => x.kind === 'task')) {
      const e = document.createElement('div'); e.className = 'rplan-empty'; e.textContent = (mode === 'bugun' ? 'Bugun' : 'Ertaga') + ' hali vazifa yöq. Pastdan qöşing yoki Solihga ayting.'; list.appendChild(e);
    }
    items.forEach((it) => {
      const row = document.createElement('div');
      row.className = 'rplan-row';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rplan-item' + (it.kind === 'block' ? ' block' : '') + (it.status === 'Bajarildi' ? ' done' : '');
      b.innerHTML = '<b></b><span></span>';
      b.firstChild.textContent = (it.start || '') + (it.end ? '–' + it.end : '');
      b.lastChild.textContent = it.title;
      b.onclick = () => away(() => openEvent(it, day, false));
      row.appendChild(b);
      // Vazifa vaqtini şu yerning özida özgartiriş (takroriy vazifaning faqat şu kungi nusxasi köçadi)
      if (it.kind === 'task' && it.status !== 'Bajarildi') {
        const t = document.createElement('input');
        t.type = 'time'; t.className = 'rplan-time'; t.value = it.start || ''; t.title = 'Vaqtni özgartiriş';
        t.onchange = () => move(it, t.value);
        row.appendChild(t);
      }
      list.appendChild(row);
    });
    const btns = box.querySelector('.rplan-btns');
    const mk = (text, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (cls) b.className = cls; b.onclick = fn; btns.appendChild(b); };
    mk('➕ Vazifa qöşiş', () => away(() => newTaskAt(day.date, '')));
    mk('🎙 Solih bilan', () => away(() => { const t = document.getElementById('talkBtn'); if (t) t.click(); }));
    if (mode === 'bugun') mk('👍 Körib çiqdim', () => { hideSheet(); hidePill(); toast('👍 Bugungi reja tayyor'); }, 'main');
    else mk('✅ Reja tayyor', done, 'main');
    sheet.onclick = (e) => { if (e.target === sheet) { hideSheet(); showPill(); } };
    document.body.appendChild(sheet);
  }

  /** Vazifani yangi vaqtga köçiradi va röyxatni yangilaydi */
  async function move(it, start) {
    if (!start || start === it.start) return;
    try {
      const r = await api('plan', { op: 'move', id: it.id, date: day.date, start: start });
      toast(r.ok ? r.text + (r.warn ? ' · ' + r.warn : '') : '⚠️ ' + (r.error || 'Xato'));
    } catch (e) { toast('⚠️ ' + e.message); }
    open();
  }

  async function done() {
    try {
      const r = await api('plan', { op: 'done' });
      // Yotiş maslahati bölsa — alohida kartoçka (reja2.js), toast'da faqat birinçi qator
      const bed = r.ok && r.bedtime && window.showBedtime;
      toast(r.ok ? (bed ? String(r.text || '').split('\n')[0] : r.text) : '⚠️ ' + (r.error || 'Xato'));
      if (bed) window.showBedtime(r.bedtime);
      if (r.ok && typeof haptic === 'function') haptic('success');
    } catch (e) { toast('⚠️ ' + e.message); return; }
    hideSheet(); hidePill();
  }

  /** Ertangi kunni serverdan olib, röyxatni körsatadi */
  async function open() {
    hidePill();
    try {
      const r = await api('days', { from: dayYmd(mode === 'bugun' ? 0 : 1), count: 1 });
      if (!r.ok) throw new Error(r.error || 'Reja olinmadi');
      day = r.days[0];
      render();
    } catch (e) { toast('⚠️ ' + e.message); showPill(); }
  }

  function fromUrl() {
    const q = new URLSearchParams(location.search);
    const m = q.get('reja');
    if (m !== 'ertaga' && m !== 'bugun') return;
    mode = m;
    q.delete('reja');
    const rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    setTimeout(open, 700);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fromUrl); else fromUrl();
})();
