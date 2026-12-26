// «Hozir nima qilay?» — bosh ekranda böş vaqtga mos işni taklif qiladi (server: nowSuggest).
// app.js dagi api(), esc(), toast(), haptic(), loadHome() dan foydalanadi.
(function () {
  const $ = (id) => document.getElementById(id);
  let cur = null;          // hozirgi taklif
  let skipped = [];        // «Boşqasi» bosilgan işlar

  function build() {
    const sum = $('summary');
    if (!sum || $('nowBtn')) return;
    sum.insertAdjacentHTML('afterend',
      '<button id="nowBtn" class="now-btn" type="button"><svg class="i"><use href="#i-sparkles"/></svg><span>Hozir nima qilay?</span><svg class="i chev"><use href="#i-next"/></svg></button>' +
      '<div id="nowCard" class="now-card hidden" aria-live="polite"></div>');
    $('nowBtn').onclick = () => { skipped = []; ask(); };
  }

  async function ask() {
    const card = $('nowCard');
    card.classList.remove('hidden');
    card.innerHTML = '<p class="now-wait">Böş vaqtingizni hisoblayapman…</p>';
    haptic('light');
    try {
      const r = await api('nowSuggest', skipped.length ? { exclude: skipped } : {});
      if (!r || !r.ok) throw new Error((r && r.error) || 'Javob kelmadi');
      if (r.taskId && skipped.includes(r.taskId)) { cur = null; render({ kind: 'none', reason: 'Boşqa mos iş qolmadi. Oldingi taklifga qaytiş uçun «Hozir nima qilay?»ni qayta bosing.' }); return; }
      cur = r; render(r);
    } catch (e) {
      card.innerHTML = '<p class="now-wait">⚠️ ' + esc(e.message) + '</p>';
    }
  }

  function render(r) {
    const card = $('nowCard');
    const hasTask = !!(r.title && r.taskId);
    card.innerHTML =
      '<div class="now-head"><small>' + (r.kind === 'now' ? 'Hozir şu iş vaqti' : hasTask ? 'Hozir qilsangiz böladi' : r.kind === 'busy' ? 'Hozir band vaqt' : 'Taklif') + '</small>' +
      '<button type="button" class="icon-btn now-x" aria-label="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
      (hasTask ? '<b class="now-title">' + esc(r.title) + '</b>' : '') +
      (r.minutesFree ? '<span class="chip">' + (hasTask && r.duration ? r.duration + ' daq iş · ' : '') + r.minutesFree + ' daq böş' + (r.until ? ' · ' + esc(r.until) + ' gaça' : '') + '</span>' : '') +
      (r.reason && (!hasTask || r.kind === 'now') ? '<p class="now-reason">' + esc(r.reason) + '</p>' : '') +
      (hasTask ? '<div class="now-acts"><button type="button" class="btn-accent now-go"><svg class="i"><use href="#i-check"/></svg><span>Boşladim</span></button>' +
        (r.kind === 'now' ? '' : '<button type="button" class="btn-ghost now-next"><svg class="i"><use href="#i-refresh"/></svg><span>Boşqasi</span></button>') + '</div>' : '');
    card.querySelector('.now-x').onclick = () => card.classList.add('hidden');
    // Tugmalar pastki panel ostida qolmasin
    requestAnimationFrame(() => card.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    if (!hasTask) return;
    card.querySelector('.now-go').onclick = start;
    if (card.querySelector('.now-next')) card.querySelector('.now-next').onclick = () => { if (cur && cur.taskId) skipped.push(cur.taskId); ask(); };
  }

  async function start() {
    if (!cur || !cur.taskId) return;
    const b = $('nowCard').querySelector('.now-go');
    b.disabled = true;
    try {
      const r = await api('start', { id: cur.taskId });
      if (!r || !r.ok) throw new Error((r && r.error) || 'Boşlanmadi');
      haptic('success'); toast('✅ Boşlandi — omad!');
      $('nowCard').classList.add('hidden');
      if (typeof loadHome === 'function') loadHome();
    } catch (e) { b.disabled = false; toast('⚠️ ' + e.message); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
