// Mac v2 — ilova qutisi (appInbox): Mac natijalari yozişmaga tüşadi, fayl kartasi va yuklab oliş.
// ilova.js dagi window.chatInject / chatIsOpen / macAfterRender, app.js dagi api(), toast(), haptic() dan foydalanadi.
(function () {
  const LAST_KEY = 'sy_inbox_last';
  const imgCache = new Map();  // fayl id → blob URL
  let busy = false;

  const getLast = () => Number(localStorage.getItem(LAST_KEY) || 0);

  /** Qutini söraydi; yangi xabarlarni suhbatga qöşadi */
  async function poll() {
    if (busy || document.hidden || !getToken()) return schedule();
    busy = true;
    try {
      const r = await api('appInbox', { since: getLast() });
      if (r && r.ok) {
        const fresh = (r.items || []).filter((x) => x.id > getLast());
        if (r.last != null) localStorage.setItem(LAST_KEY, String(Math.max(getLast(), Number(r.last) || 0)));
        else if (fresh.length) localStorage.setItem(LAST_KEY, String(fresh[fresh.length - 1].id));
        if (fresh.length) {
          const open = window.chatIsOpen && window.chatIsOpen();
          window.chatInject(fresh);
          if (!open) { haptic('light'); toast('💻 Mac: ' + String(fresh[fresh.length - 1].text || 'yangi xabar').slice(0, 60)); }
        }
      }
    } catch (e) { /* oflayn — keyingi safar */ }
    busy = false;
    schedule();
  }

  /** Suhbat oçiq bölsa tez-tez (2,5 s), yöqsa 15 s */
  function schedule() {
    setTimeout(poll, window.chatIsOpen && window.chatIsOpen() ? 2500 : 15000);
  }

  async function fetchFile(id) {
    const r = await api('macFile', { id });
    if (!r || !r.ok) throw new Error((r && r.error) || 'Fayl topilmadi');
    const bin = atob(r.data); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return { blob: new Blob([u], { type: r.mime || 'application/octet-stream' }), name: r.name || 'fayl' };
  }

  async function download(card, btn) {
    const id = card.dataset.fid;
    btn.disabled = true;
    try {
      const f = await fetchFile(id);
      const url = URL.createObjectURL(f.blob);
      const a = document.createElement('a'); a.href = url; a.download = f.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      haptic('success');
    } catch (e) { toast('⚠️ ' + e.message); }
    btn.disabled = false;
  }

  /** Render'dan keyin: rasm kartalarida kiçik körinişni yuklaydi, «Yuklab oliş» tugmasini ulaydi */
  window.macAfterRender = function (list) {
    list.querySelectorAll('.fcard').forEach((card) => {
      const id = card.dataset.fid;
      const btn = card.querySelector('.fdl');
      if (btn) btn.onclick = () => download(card, btn);
      const img = card.querySelector('.fimg');
      if (!img) return;
      if (imgCache.has(id)) { img.src = imgCache.get(id); return; }
      fetchFile(id).then((f) => { const u = URL.createObjectURL(f.blob); imgCache.set(id, u); img.src = u; }).catch(() => img.remove());
    });
  };

  document.addEventListener('DOMContentLoaded', () => setTimeout(poll, 3000));
  if (document.readyState !== 'loading') setTimeout(poll, 3000);
})();
