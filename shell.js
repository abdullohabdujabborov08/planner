// Ilova qobiği: pastki bölimlar paneli (Bosh · Vazifalar · Agentlar · Sozlamalar), papkalar va «varaq çevirişi» animatsiyasi.
// Bosh ekran qisqa: faqat bugungi reja; qolgani papkalar içida. app.js dagi go(), SCREENS, ico() dan foydalanadi.
(function () {
  const el = (id) => document.getElementById(id);
  // Ekran çuqurligi: bosh 0, papkalar 1, papka içidagi ekranlar 2 — çuqurroqqa ötsak varaq o'ngdan keladi
  const DEPTH = { home: 0, tasks: 1, agents: 1 };
  const TABS = ['home', 'tasks', 'agents'];
  const depth = (n) => (n in DEPTH ? DEPTH[n] : 2);
  let prev = 'home';

  // Ekran almaşganda yön bilan animatsiya + pastki panel faqat asosiy ekranlarda
  const origGo = window.go;
  window.go = function (name, push) {
    const dir = depth(name) > depth(prev) ? 'fwd' : depth(name) < depth(prev) ? 'back' : '';
    origGo.apply(this, arguments);
    const sc = el('screen-' + name);
    // Keç yaratiladigan ekran (news, sales...) «hidden» bilan qurilsa — birinçi bosişda körinsin
    if (sc && sc.classList.contains('hidden')) sc.classList.remove('hidden');
    if (sc && dir && prev !== name) {
      sc.classList.remove('turn-fwd', 'turn-back');
      void sc.offsetWidth;
      sc.classList.add('turn-' + dir);
    }
    prev = name;
    syncTabs(name);
  };

  function syncTabs(name) {
    const bar = el('tabbar');
    if (!bar) return;
    const show = TABS.indexOf(name) >= 0;
    bar.classList.toggle('hidden', !show);
    document.body.classList.toggle('has-tabbar', show);
    bar.querySelectorAll('button[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === name));
  }

  function addIcons() {
    const sym = document.querySelector('svg symbol');
    if (!sym || el('i-home')) return;
    sym.parentNode.insertAdjacentHTML('beforeend',
      '<symbol id="i-home" viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></symbol>' +
      '<symbol id="i-sliders" viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></symbol>');
  }

  function init() {
    addIcons();
    // Pastki panel
    el('tabbar').querySelectorAll('button[data-t]').forEach((b) => {
      b.onclick = () => {
        const t = b.dataset.t;
        if (typeof haptic === 'function') haptic('light');
        if (t === 'settings') { const s = el('setBtn'); if (s) s.click(); return; }
        if (location.hash.replace('#', '') !== t || t !== 'home') go(t);
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      };
    });
    // Papka plitkalari
    el('fTasks').onclick = () => go('tasks');
    el('fAgents').onclick = () => go('agents');
    el('tasksBack').onclick = () => go('home');
    el('agentsBack').onclick = () => go('home');
    el('tPlanner').onclick = () => { if (typeof setView === 'function') setView('day'); go('planner'); };
    prev = (typeof currentRoute === 'function' ? currentRoute() : 'home');
    syncTabs(prev);
    // Qayta yuklanganda yoki orqaga bosilganda ham panel töğri körinsin
    window.addEventListener('popstate', () => { prev = typeof currentRoute === 'function' ? currentRoute() : 'home'; syncTabs(prev); });
    // Papkalardagi qisqa xulosalar (ma'lumot kelganda yangilanadi)
    document.addEventListener('today-data', () => foldersSub());
    foldersSub();
    new MutationObserver(foldersSub).observe(el('modules'), { childList: true });
  }

  // «Keyinroq» soni va agentlar soni — papka ostidagi qisqa matn
  function foldersSub() {
    const n = el('modules') ? el('modules').querySelectorAll('.module:not(.soon):not(.jarvis)').length : 0;
    if (el('fAgentsSub')) el('fAgentsSub').textContent = n ? 'Solih va ' + n + ' ta agent' : 'Solih va yordamçi agentlar';
    const inbox = el('inboxCount');
    const k = inbox && !inbox.classList.contains('hidden') ? Number(inbox.textContent) || 0 : 0;
    if (el('fTasksSub')) el('fTasksSub').textContent = k ? 'Keyinroq qutisida ' + k + ' ta' : 'Kalendar, takroriy, qöşimça, keyinroq';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
