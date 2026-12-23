/*
 * face.js — yaqin odamlarni taniş (Solih kamerasi uçun). Hammasi şu qurilmaning özida işlaydi.
 * Saqlanadigani rasm emas, yuz «izi»: 128 ta raqam. Iz serverga ham, Google'ga ham yuborilmaydi — faqat localStorage'da ('sy_faces').
 * Faqat Abdulloh «Eslat» tugmasi bilan, odamning roziligi bilan qöşganlar taniladi; begona yuz uçun hech narsa saqlanmaydi.
 * Kutubxona: face/ papkasi (@vladmandic/face-api, MIT), faqat kerak bölganda yuklanadi.
 */
(function () {
  const KEY = 'sy_faces';
  const SHOTS = 3;          // bir marta eslatganda olinadigan izlar
  const MAX_SAMPLES = 6;    // bir odam uçun eng köpi (qayta eslatilsa, eskisi çiqib ketadi)
  const THRESHOLD = 0.5;    // ikki iz orasi şundan yaqin bölsa — öşa odam (kutubxona tavsiyasi 0.6; adaşmaslik uçun qattiqroq)
  const MARGIN = 0.04;      // ikki odam deyarli bir xil yaqin bölsa — taxmin qilmaymiz
  const MIN_FACE = 90;      // eslatişda yuz kamida şunça piksel bölsin
  const INPUT = 608;        // qidiriş aniqligi: 320 da telefonning tik kadridagi ikkinçi yuz köpinça topilmay qoldi, 608 da topildi
  const BASE = new URL('face/', (document.currentScript && document.currentScript.src) || location.href).href;
  let script = null, nets = null;

  function read() {
    try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter((p) => p && p.name && Array.isArray(p.d)) : []; } catch (e) { return []; }
  }
  function write(a) {
    try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { throw new Error('Qurilmada joy yetmadi, saqlanmadi'); }
  }

  function dist(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); }

  /** Izga eng yaqin odam: { name, d } yoki null */
  function match(desc, people) {
    const near = people.map((p) => ({ name: p.name, d: Math.min.apply(null, p.d.map((s) => dist(desc, s))) })).sort((x, y) => x.d - y.d);
    if (!near.length || !(near[0].d < THRESHOLD)) return null;
    if (near[1] && near[1].d - near[0].d < MARGIN) return null;
    return near[0];
  }

  function offline() { const e = new Error('Yuz taniş yuklanmadi'); e.offline = true; return e; }

  function loadScript() {
    if (!script) {
      script = new Promise((res, rej) => {
        const sc = document.createElement('script');
        sc.src = BASE + 'face-api.js';
        sc.onload = res;
        sc.onerror = () => { script = null; sc.remove(); rej(offline()); };
        document.head.appendChild(sc);
      });
    }
    return script;
  }

  function load() {
    if (!nets) {
      nets = (async () => {
        await loadScript();
        const tf = faceapi.tf;
        await tf.setBackend('webgl').catch(() => {});
        await tf.ready();
        try { tf.env().set('WEBGL_DELETE_TEXTURE_THRESHOLD', 0); } catch (e) { /* xotirani darhol boşatiş — şart emas */ }
        const n = faceapi.nets;
        await Promise.all([n.tinyFaceDetector.loadFromUri(BASE), n.faceLandmark68Net.loadFromUri(BASE), n.faceRecognitionNet.loadFromUri(BASE)]).catch(() => { throw offline(); });
      })();
      nets.catch(() => { nets = null; });
    }
    return nets;
  }

  async function scan(video) {
    await load();
    if (!video.videoWidth || video.readyState < 2) throw new Error('Kamera öçdi, saqlanmadi'); // aks holda kutubxona kadr kutib qotib qoladi
    return faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: INPUT, scoreThreshold: 0.5 })).withFaceLandmarks().withFaceDescriptors();
  }

  window.Faces = {
    names() { return read().map((p) => p.name); },
    remove(name) { write(read().filter((p) => p.name !== name)); },
    loaded() { return !!nets; },

    /** Kadrdagi taniş odamlar: [{ name, box: { x, y, width, height } }]. Notanişlar qaytarilmaydi. */
    async recognize(video) {
      const people = read();
      if (!people.length) return [];
      const best = {};
      (await scan(video)).forEach((f) => {
        const m = match(Array.from(f.descriptor), people);
        if (!m || (best[m.name] && best[m.name].d <= m.d)) return;
        const b = f.detection.box;
        best[m.name] = { name: m.name, d: m.d, box: { x: b.x, y: b.y, width: b.width, height: b.height } };
      });
      return Object.keys(best).map((n) => best[n]);
    },

    /** Kadrda aniq bitta yuz bölsa, uni şu ism bilan eslab qoladi (3 ta iz) */
    async enroll(video, name, onReady) {
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!name) throw new Error('Ismni yozing');
      await load();
      if (onReady) onReady();
      const got = [];
      let why = 'Yuz körinmadi. Yorug\'roq joyda kameraga qarang';
      for (let i = 0; i < SHOTS + 4 && got.length < SHOTS; i++) {
        const f = await scan(video);
        if (f.length > 1) throw new Error('Kadrda faqat bitta odam tursin');
        if (f.length === 1) {
          if (f[0].detection.box.width < MIN_FACE) why = 'Kameraga yaqinroq keling';
          else got.push(Array.from(f[0].descriptor).map((x) => Math.round(x * 1e4) / 1e4));
        }
        if (got.length < SHOTS) await new Promise((r) => setTimeout(r, 350));
      }
      if (got.length < SHOTS) throw new Error(why);
      // Uçala iz bir odamniki bölsin (kadrda odam almaşgan bölsa — saqlamaymiz)
      if (got.some((x) => dist(x, got[0]) > THRESHOLD)) throw new Error('Kadrda faqat bitta odam tursin');
      const a = read();
      let p = a.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (!p) { p = { name: name, d: [] }; a.push(p); }
      p.d = p.d.concat(got).slice(-MAX_SAMPLES);
      write(a);
    },

    /** Kamera öçganda modellarni xotiradan olib taşlaydi (iPhone uçun muhim); keyingi safar keşdan yuklanadi */
    free() {
      if (!nets) return;
      const was = nets;
      nets = null;
      was.then(() => { if (nets) return; const n = faceapi.nets; [n.tinyFaceDetector, n.faceLandmark68Net, n.faceRecognitionNet].forEach((x) => { try { x.dispose(); } catch (e) { /* */ } }); }).catch(() => {});
    },
    _match: match
  };
})();
