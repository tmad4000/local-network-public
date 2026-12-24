(() => {
  const byId = id => document.getElementById(id);
  const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const records = [...byId('directory-records').content.querySelectorAll('li')].map(row => ({
    row, text: fold(row.dataset.search), link: row.querySelector('a'),
    file: row.querySelector('a').getAttribute('href')
  }));
  const returnPath = byId('directory-records').dataset.returnPath || 'person-profiles/index.html';
  const input = byId('search'), count = byId('count'), limit = 50;
  let page = 1;
  function setRoute(mode) {
    const params = new URLSearchParams();
    if (input.value) params.set('q', input.value);
    if (page > 1) params.set('page', page);
    const hash = params.size ? '#' + params : '';
    history[mode](history.state, '', location.pathname + location.search + hash);
  }
  function controls(id, pages) {
    const nav = byId(id);
    nav.replaceChildren();
    nav.hidden = pages < 2;
    if (nav.hidden) return;
    function button(label, destination, disabled) {
      const item = document.createElement('button');
      item.type = 'button';
      item.textContent = label;
      item.disabled = disabled;
      if (typeof label === 'number') {
        item.setAttribute('aria-label', 'Page ' + label);
        if (page === label) item.setAttribute('aria-current', 'page');
      }
      item.onclick = () => {
        page = destination;
        setRoute('pushState');
        render();
        count.focus({preventScroll:true});
        count.scrollIntoView({block:'nearest'});
      };
      nav.append(item);
    }
    button('Previous', page - 1, page === 1);
    let last = 0;
    for (let i = 1; i <= pages; i++) {
      if (i !== 1 && i !== pages && Math.abs(i - page) > 2) continue;
      if (last && i - last > 1) nav.append('…');
      button(i, i, page === i);
      last = i;
    }
    button('Next', page + 1, page === pages);
  }
  function render() {
    const words = fold(input.value).trim().split(/\s+/).filter(Boolean);
    const matches = records.filter(record => words.every(word => record.text.includes(word)));
    const pages = Math.max(1, Math.ceil(matches.length / limit));
    if (page > pages) { page = pages; setRoute('replaceState'); }
    const start = (page - 1) * limit;
    const visible = matches.slice(start, start + limit);
    count.textContent = (matches.length ? (start + 1) + '–' + (start + visible.length) + ' of ' : '') + matches.length + ' people';
    for (const record of visible) {
      record.link.href = record.file + '?return=' + encodeURIComponent(returnPath + location.hash);
    }
    byId('directory-page').replaceChildren(...visible.map(record => record.row));
    controls('directory-pages-top', pages);
    controls('directory-pages-bottom', pages);
  }
  function restore() {
    const params = new URLSearchParams(location.hash.slice(1));
    input.value = params.get('q') || '';
    const value = Number(params.get('page'));
    page = Number.isSafeInteger(value) && value > 0 ? value : 1;
    render();
    try {
      const position = sessionStorage.getItem('profile-directory-return:' + location.hash);
      if (position !== null) {
        sessionStorage.removeItem('profile-directory-return:' + location.hash);
        requestAnimationFrame(() => scrollTo(0, Number(position)));
      }
    } catch {}
  }
  byId('directory-page').addEventListener('click', event => {
    if (!event.target.closest('a')) return;
    try { sessionStorage.setItem('profile-directory-return:' + location.hash, String(scrollY)); } catch {}
  });
  input.addEventListener('input', () => { page = 1; setRoute('replaceState'); render(); });
  addEventListener('hashchange', restore);
  restore();
})();
