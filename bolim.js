// Bosh sahifadagi ikki bölim: «Takroriy vazifalar» (har kungi işlar + namoz vaqtlari)
// va «Qöşimça vazifalar» (uçraşuvlar va boşqa bir martalik işlar).
// Ma'lumot serverdagi 'days' javobidan olinadi: item.rec bor vazifa — takroriy, yöq — qöşimça.
(function () {
  const el = (id) => document.getElementById(id);
  const signedIn = () => IN_TELEGRAM || !!getToken();
  const DAYS_AHEAD = 14;
  const WD = ['Ya', 'Du', 'Se', 'Ço', 'Pa', 'Ju', 'Şa'];
  const PRAYERS = ['Bomdod', 'Quyoş', 'Peşin', 'Asr', 'Şom', 'Xufton'];
  let kind = 'rec';

  // Namoz vaqtimi? Server qaysi şaklda yuborsa ham taniymiz
  function isPrayer(it) {
    if (it.group) return it.group === 'prayer';
    if (it.kind === 'prayer') return true;
    const t = String(it.type || it.category || '').toLowerCase();
    if (t === 'namoz') return true;
    const title = String(it.title || '').toLowerCase().replace(/sh/g, 'ş');
    return PRAYERS.some((p) => title.indexOf(p.toLowerCase()) === 0) || /namoz/.test(title);
  }

  // Ikonkalar: qöşimça vazifalar uçun "qatlamlar", namoz uçun oy
  function addIcons() {
    const sym = document.querySelector('svg symbol');
    if (!sym || document.getElementById('i-layers')) return;
    sym.parentNode.insertAdjacentHTML('beforeend',
      '<symbol id="i-layers" viewBox="0 0 24 24"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/></symbol>');
  }

  // Bosh sahifadagi tezkor tugmalar va bölim oynasi
  function buildUi() {
    const quick = document.querySelector('.quick');
    quick.classList.add('quick-2');
    quick.insertAdjacentHTML('beforeend',
      '<button id="qRec" class="quick-btn" type="button"><svg class="i"><use href="#i-repeat"/></svg><span>Takroriy vazifalar</span></button>' +
      '<button id="qExtra" class="quick-btn" type="button"><svg class="i"><use href="#i-layers"/></svg><span>Qöşimça vazifalar</span></button>');
    document.body.insertAdjacentHTML('beforeend',
      '<div id="bolimSheet" class="sheet hidden"><div class="sheet-card bolim-card"><i class="grab"></i>' +
      '<div class="sheet-head"><b id="bolimTitle"></b>' +
      '<button id="bolimClose" class="icon-btn" aria-label="Yopiş" title="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
      '<div id="bolimBody" class="bolim-body"></div>' +
      '<button id="bolimAdd" class="btn-accent bolim-add" type="button"><svg class="i"><use href="#i-plus"/></svg><span></span></button>' +
      '</div></div>');
  }

  function open(k) {
    if (!signedIn()) return;
    kind = k;
    el('bolimTitle').innerHTML = k === 'rec'
      ? '<svg class="i"><use href="#i-repeat"/></svg>Takroriy vazifalar'
      : '<svg class="i"><use href="#i-layers"/></svg>Qöşimça vazifalar';
    el('bolimAdd').querySelector('span').textContent = k === 'rec' ? 'Takroriy vazifa qöşiş' : 'Uçraşuv yoki iş qöşiş';
    el('bolimBody').innerHTML = '<div class="skel"></div><div class="skel"></div>';
    el('bolimSheet').classList.remove('hidden');
    load();
  }

  function close() { el('bolimSheet').classList.add('hidden'); }

  let recData = null;

  async function load() {
    const my = kind;
    if (my === 'rec') {
      // Avval serverning maxsus röyxati ('recurring'), bölmasa 'days' dan hisoblaymiz
      try {
        const r = await api('recurring');
        if (r && r.ok && Array.isArray(r.items)) {
          if (my === kind) { recData = r; el('bolimBody').innerHTML = renderRecApi(r); bindStop(); bindStreak(); bindRest(); }
          return;
        }
      } catch (e) { /* eski server — pastdagi yöl */ }
    }
    try {
      const data = await api('days', { from: ymd(today(0)), count: DAYS_AHEAD });
      if (!data.ok) throw new Error(data.error || 'Xatolik');
      if (my !== kind) return;
      el('bolimBody').innerHTML = my === 'rec' ? renderRec(data.days) : renderExtra(data.days);
    } catch (e) {
      el('bolimBody').innerHTML = '<div class="error">' + ico('alert', 'xs') + esc(e.message) + '</div>';
    }
  }

  // Takroriy: bir xil nomli vazifalarni birlaştirib, qaysi kunlari ekanini körsatamiz
  function renderRec(days) {
    const week = days.slice(0, 7);
    const map = new Map();
    week.forEach((d) => {
      const wd = new Date(d.date + 'T12:00:00').getDay();
      d.items.filter((x) => x.kind === 'task' && x.rec && !isPrayer(x)).forEach((x) => {
        const key = x.title.toLowerCase();
        const r = map.get(key) || { title: x.title, start: x.start, end: x.end, rec: x.rec, days: new Set() };
        r.days.add(wd);
        map.set(key, r);
      });
    });
    const list = [...map.values()].sort((a, b) => a.start.localeCompare(b.start));
    const prayers = (days[0] ? days[0].items : []).filter(isPrayer).sort((a, b) => a.start.localeCompare(b.start));

    let html = '<h3 class="bolim-h"><svg class="i"><use href="#i-moon"/></svg>Bugungi namoz vaqtlari</h3>';
    html += prayers.length
      ? '<div class="namoz">' + prayers.map((p) => {
        const past = p.start < nowHM();
        return '<div class="namoz-i' + (past ? ' past' : '') + '"><b>' + esc(p.title.replace(/\s*namoz[iı]?$/i, '')) + '</b><span>' + esc(p.start) + '</span></div>';
      }).join('') + '</div>'
      : '<p class="bolim-empty">Namoz vaqtlari tez orada şu yerda çiqadi.</p>';

    html += '<h3 class="bolim-h"><svg class="i"><use href="#i-repeat"/></svg>Har kungi va haftalik işlar</h3>';
    html += list.length
      ? list.map((r) => '<div class="bolim-row"><span class="time">' + esc(r.start) + '–' + esc(r.end) + '</span>' +
        '<span class="bolim-t"><b>' + esc(r.title) + '</b><em>' + freq(r) + '</em></span></div>').join('')
      : '<p class="bolim-empty">Takroriy vazifa hali yöq. Masalan: «har kuni 20:00 da kreativ iş».</p>';
    return html;
  }

  // Server röyxatidan: namozlar + takroriy andozalar (töxtatiş tugmasi bilan)
  function renderRecApi(r) {
    const now = nowHM();
    const pr = r.prayer || {};
    let html = '<h3 class="bolim-h"><svg class="i"><use href="#i-moon"/></svg>Bugungi namoz vaqtlari' + (pr.streak && pr.streak.count ? '<button type="button" class="fire-btn" data-sid="prayer">' + fire(pr.streak.count) + '</button>' : '') + '</h3>';
    if (pr.enabled === false) html += '<p class="bolim-empty">Namoz vaqtlari öçirilgan. Sozlamalardan yoqişingiz mumkin.</p>';
    else if (pr.today && pr.today.length) {
      html += '<div class="namoz">' + pr.today.map((p) => '<div class="namoz-i' + (p.time < now ? ' past' : '') + '"><b>' + esc(p.name) + '</b><span>' + esc(p.time) + '</span></div>').join('') + '</div>';
    } else html += '<p class="bolim-empty">Namoz vaqtlari yuklanmadi.</p>';
    const items = r.items.slice().sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
    if (r.rest) {
      // Dam kuni: seriya uzilmaydi, oyiga 3 ta
      const rs = r.rest, on = !!rs.today;
      html += '<div class="rest-row"><span><b>' + (on ? 'Bugun dam kuni' : 'Bugun dam olasizmi?') + '</b><small>' + (on ? 'Seriyalar uzilmaydi' : 'Seriya uzilmaydi') + ' · bu oy qoldi: ' + (rs.left != null ? rs.left : '—') + ' / ' + (rs.limit || 3) + '</small></span>' +
        '<button type="button" class="' + (on ? 'btn-ghost' : 'btn-accent') + ' rest-btn"' + (!on && rs.left === 0 ? ' disabled' : '') + '>' + (on ? 'Bekor qiliş' : 'Bugun dam') + '</button></div>';
    }
    html += '<h3 class="bolim-h"><svg class="i"><use href="#i-repeat"/></svg>Har kungi va haftalik işlar</h3>';
    html += items.length
      ? items.map((x) => '<div class="bolim-row" data-id="' + esc(x.id) + '"><span class="time">' + esc(x.time || '—') + '</span>' +
        '<span class="bolim-t" data-sid="' + esc(x.id) + '"><b>' + esc(x.title) + (x.streak && x.streak.count ? fire(x.streak.count) : '') + '</b><em>' + esc(x.ruleText || '') + (x.duration ? ' · ' + dur(x.duration) : '') + '</em>' + streak(x.streak) + '</span>' +
        '<button class="bolim-stop" type="button" aria-label="Töxtatiş" title="Töxtatiş"><svg class="i"><use href="#i-ban"/></svg></button></div>').join('')
      : '<p class="bolim-empty">Takroriy vazifa hali yöq. Masalan: «har kuni 20:00 da kreativ iş».</p>';
    return html;
  }

  // Olov belgisi + ketma-ket kunlar soni
  const FIRE = '<svg class="fire-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5-1.5 5-1.5 7.5 0 1.4 1 2.5 2.3 2.5 1.6 0 2.4-1.3 2.2-3 2.2 1.6 3.5 4 3.5 6.5A6.5 6.5 0 0 1 12 22a6.5 6.5 0 0 1-6.5-6.5C5.5 10 12 7.5 12 2z"/></svg>';
  function fire(n) { return '<span class="fire" title="' + n + ' kun ketma-ket">' + FIRE + n + '</span>'; }

  // Odat seriyasi: oxirgi 7 kun nuqtalari (bugungi katak chegarali)
  function streak(st) {
    if (!st || !Array.isArray(st.last7)) return '';
    // Server last7'da faqat true/false beradi — kiçigi qilingan kunni last30'dan olamiz
    const l30 = Array.isArray(st.last30) && st.last30.length >= 7 ? st.last30.slice(-7) : null;
    return '<span class="streak">' + st.last7.map((ok, i) => '<i class="' + ((l30 && l30[i] === 'mini') || ok === 'mini' ? 'st-mini' : ok ? 'on' : '') + (i === st.last7.length - 1 ? ' today' : '') + '"></i>').join('') +
      (st.count > 1 ? '<small>' + st.count + ' kun ketma-ket</small>' : '') + '</span>';
  }

  // Iş bosilganda: 30 kunlik kiçik kalendar
  function bindStreak() {
    el('bolimBody').querySelectorAll('[data-sid]').forEach((n) => {
      n.style.cursor = 'pointer';
      n.onclick = () => {
        const id = n.dataset.sid, r = recData || {};
        const x = id === 'prayer' ? { title: 'Namozlar', streak: (r.prayer || {}).streak } : (r.items || []).find((i) => String(i.id) === id);
        if (x && x.streak && Array.isArray(x.streak.last30)) openCal(x);
      };
    });
  }

  function openCal(x) {
    let sh = el('streakSheet');
    if (!sh) {
      document.body.insertAdjacentHTML('beforeend', '<div id="streakSheet" class="sheet hidden"><div class="sheet-card"><i class="grab"></i>' +
        '<div class="sheet-head"><b id="skTitle"></b><button id="skClose" class="icon-btn" aria-label="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
        '<div id="skBody"></div></div></div>');
      sh = el('streakSheet');
      el('skClose').onclick = () => sh.classList.add('hidden');
      sh.onclick = (e) => { if (e.target === sh) sh.classList.add('hidden'); };
    }
    const st = x.streak, a = st.last30, n = a.length;
    // Bugun hali tugamagan bölsa (today: 'open') hisobga kirmaydi
    const cnt = st.today === 'open' ? a.slice(0, -1) : a; // dam kunlari ('rest') hisobga kirmaydi
    const done = cnt.filter((v) => v === 1).length, minis = cnt.filter((v) => v === 'mini').length;
    const total = cnt.filter((v) => v === 1 || v === 0 || v === 'mini').length;
    const WD = ['Ya', 'Du', 'Se', 'Ço', 'Pa', 'Ju', 'Şa'];
    const t = new Date(); t.setHours(12, 0, 0, 0);
    const first = new Date(t); first.setDate(t.getDate() - (n - 1));
    const pad = (first.getDay() + 6) % 7; // duşanbadan boşlanadi
    let cells = WD.slice(1).concat(WD[0]).map((w) => '<span class="st-wd">' + w + '</span>').join('');
    for (let i = 0; i < pad; i++) cells += '<span></span>';
    a.forEach((v, i) => {
      const d = new Date(first); d.setDate(first.getDate() + i);
      cells += '<span class="st-c' + (v === 1 ? ' on' : v === 'mini' ? ' st-mini' : v === 0 ? ' miss' : v === 'rest' ? ' rest' : ' none') + (i === n - 1 ? ' today' : '') + '" title="' + d.getDate() + '.' + (d.getMonth() + 1) + '">' + d.getDate() + '</span>';
    });
    el('skTitle').textContent = x.title;
    el('skBody').innerHTML = '<div class="st-top">' + FIRE.replace('fire-i', 'fire-i big') + '<span><b>' + (st.count || 0) + ' kun</b> ketma-ket' + (st.today === 'open' ? ' · bugun hali qilinmadi' : st.today === 'done' ? ' · bugun bajarildi' : st.today === 'rest' ? ' · bugun dam kuni' : '') + '</span></div>' +
      '<div class="st-grid">' + cells + '</div>' +
      '<p class="st-sum">30 kunda ' + done + ' / ' + total + ' marta bajarildi' + (minis ? ' · ' + minis + ' marta kiçigi' : '') + '</p>' +
      '<p class="st-leg"><span><i class="on"></i>Bajarildi</span>' + (minis || x.mini ? '<span><i class="st-mini"></i>Kiçigi qilindi</span>' : '') + '<span><i class="miss"></i>Bajarilmadi</span><span><i class="rest"></i>Dam kuni</span><span><i class="none"></i>Vazifa yöq edi</span></p>' +
      (x.id && 'mini' in x ? miniForm(x) : '');
    bindMini(x);
    sh.classList.remove('hidden');
  }

  // Odatning kiçik varianti: qiyin kunda shuni qilsa ham seriya uzilmaydi
  function miniForm(x) {
    return '<div class="mini-box"><b>Kiçik varianti</b><small>Qiyin kunda şuni qilsangiz ham seriya uzilmaydi.</small>' +
      '<div class="mini-row"><input id="skMini" maxlength="60" placeholder="Masalan: 1 varoq öqiş"><button id="skMiniSave" type="button" class="btn-accent">Saqlaş</button></div></div>';
  }
  function bindMini(x) {
    const inp = el('skMini'), b = el('skMiniSave');
    if (!inp || !b) return;
    inp.value = x.mini || '';
    b.onclick = async () => {
      setBusy(b, true);
      try {
        const r = await api('recurringMini', { id: x.id, mini: inp.value.trim() });
        if (!r || !r.ok) throw new Error((r && r.error) || 'Saqlanmadi');
        x.mini = r.mini || null;
        haptic('success'); toast(x.mini ? '🌱 Kiçik variant saqlandi' : 'Kiçik variant olib taşlandi');
      } catch (e) { toast('⚠️ ' + e.message); } finally { setBusy(b, false); }
    };
  }

  // Davomiylik: 90 → «1 soat 30 daq»
  function dur(m) {
    m = Number(m) || 0;
    const h = Math.floor(m / 60), r = m % 60;
    return (h ? h + ' soat' : '') + (h && r ? ' ' : '') + (r ? r + ' daq' : '');
  }

  // Töxtatiş: birinçi bosişda söraydi, ikkinçisida töxtatadi (tasodifiy bosişdan himoya)
  // «Bugun dam» tugmasi
  function bindRest() {
    const b = el('bolimBody').querySelector('.rest-btn');
    if (!b) return;
    b.onclick = async () => {
      const off = !!(recData && recData.rest && recData.rest.today);
      b.disabled = true;
      try {
        const r = await api('streakRest', off ? { off: true } : {});
        if (!r || !r.ok) throw new Error((r && r.error) || 'Saqlanmadi');
        haptic('success'); toast(off ? 'Dam kuni olib taşlandi' : '🌙 Bugun dam — seriyalar uzilmaydi');
        load();
      } catch (e) { b.disabled = false; toast('⚠️ ' + e.message); }
    };
  }

  function bindStop() {
    el('bolimBody').querySelectorAll('.bolim-stop').forEach((b) => {
      b.onclick = async () => {
        if (!b.classList.contains('ask')) {
          b.classList.add('ask');
          b.innerHTML = '<span>Töxtatilsinmi?</span>';
          setTimeout(() => { if (b.isConnected && b.classList.contains('ask')) { b.classList.remove('ask'); b.innerHTML = ico('ban'); } }, 3500);
          return;
        }
        const row = b.closest('.bolim-row');
        setBusy(b, true);
        try {
          const r = await api('recurringStop', { id: row.dataset.id });
          if (!r.ok) throw new Error(r.error || 'Töxtatilmadi');
          haptic('success');
          toast('✖️ Töxtatildi');
          row.remove();
        } catch (e) {
          toast('⚠️ ' + e.message);
          setBusy(b, false);
        }
      };
    });
  }

  // Takrorlaniş yozuvi: server matn yuborsa öşani, aks holda kunlardan hisoblaymiz
  function freq(r) {
    if (typeof r.rec === 'string' && r.rec.length > 1) return esc(r.rec);
    if (r.days.size >= 7) return 'Har kuni';
    const order = [1, 2, 3, 4, 5, 6, 0];
    const list = order.filter((d) => r.days.has(d));
    if (list.length === 5 && !r.days.has(6) && !r.days.has(0)) return 'Iş kunlari';
    return list.map((d) => WD[d]).join(', ');
  }

  // Qöşimça: kelasi 14 kundagi bir martalik vazifalar, sana böyiça guruhlab
  function renderExtra(days) {
    const now = nowHM();
    const todayKey = ymd(today(0));
    let html = '';
    days.forEach((d) => {
      const items = d.items.filter((x) => x.kind === 'task' && (x.group ? x.group === 'extra' : !x.rec && !isPrayer(x)) && x.status !== 'Bekor')
        .filter((x) => !(d.date === todayKey && x.status === 'Bajarildi' && x.end < now));
      if (!items.length) return;
      html += '<h3 class="bolim-h bolim-date">' + esc(d.label) + (d.label.indexOf(d.weekday) === -1 ? ' · ' + esc(d.weekday) : '') + '</h3>';
      html += items.map((x) => '<div class="bolim-row' + (x.status === 'Bajarildi' ? ' done' : '') + '"><span class="time">' + esc(x.start) + '–' + esc(x.end) + '</span>' +
        '<span class="bolim-t"><b>' + (x.status === 'Bajarildi' ? ico('check', 'xs') : '') + esc(x.title) + '</b>' + (x.category ? '<em>' + esc(x.category) + '</em>' : '') + '</span></div>').join('');
    });
    return html || '<p class="bolim-empty">Kelasi 2 haftada qöşimça vazifa yöq. Uçraşuv yoki boşqa iş qöşing.</p>';
  }

  // Qöşiş: odatdagi vazifa oynasi, takroriy bölsa matnga misol qöyamiz
  function add() {
    close();
    go('planner');
    openSheet();
    if (kind === 'rec') {
      const t = el('taskText');
      t.value = 'Har kuni ';
      t.setSelectionRange(t.value.length, t.value.length);
    }
  }

  function init() {
    addIcons();
    buildUi();
    el('qRec').onclick = () => open('rec');
    el('qExtra').onclick = () => open('extra');
    el('bolimClose').onclick = close;
    el('bolimAdd').onclick = add;
    el('bolimSheet').onclick = (e) => { if (e.target.id === 'bolimSheet') close(); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
