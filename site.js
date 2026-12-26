// Top menu dropdowns and site search. Loaded with `defer` on every page.
(() => {
  // The site used to be one page: send old links like index.html#patents to the new pages.
  const MOVED = {
    'experience.html': ['experience', 'mechanical', 'power', 'robotics', 'skills'],
    'projects.html': ['grassvio', 'imr-robot', 'projects', 'projects-robotics', 'projects-software'],
    'credentials.html': ['certificates', 'credentials', 'education', 'licenses'],
    'publications.html': ['books', 'papers', 'patents', 'publications'],
    'press.html': ['interview', 'press', 'recognition'],
    'service.html': ['peer-review', 'service', 'volunteering'],
    'offerings.html': ['consulting', 'flashcards', 'offer-books', 'offerings', 'pcb'],
  };
  if (document.querySelector('.hero .domains') && location.hash) {
    const id = location.hash.slice(1);
    const page = Object.keys(MOVED).find(p => MOVED[p].includes(id));
    if (page) location.replace(page + location.hash);
  }

  // ---------- Menu ----------
  const nav = document.querySelector('nav');
  const toggle = nav.querySelector('.menu-toggle');
  const tops = [...nav.querySelectorAll('.menu > li > button')];
  const wide = matchMedia('(min-width: 821px)');
  const isOpen = b => b.getAttribute('aria-expanded') === 'true';
  const set = (b, open) => b.setAttribute('aria-expanded', open);
  const closeSubs = except => tops.forEach(b => b !== except && set(b, false));
  const closeAll = () => { closeSubs(); set(toggle, false); };

  toggle.addEventListener('click', () => {
    const open = !isOpen(toggle);
    closeAll();
    set(toggle, open);
  });
  tops.forEach(b => {
    const li = b.parentElement;
    let hovered = false; // opened by hover: the first click keeps it open
    li.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || !wide.matches || isOpen(b)) return;
      closeSubs(b); set(b, true); hovered = true;
    });
    li.addEventListener('pointerleave', e => {
      if (e.pointerType === 'mouse' && wide.matches) { set(b, false); hovered = false; }
    });
    b.addEventListener('click', () => {
      const open = hovered || !isOpen(b);
      hovered = false;
      closeSubs(b); set(b, open);
    });
  });
  nav.addEventListener('click', e => { if (e.target.closest('a')) closeAll(); });
  document.addEventListener('click', e => { if (!nav.contains(e.target)) closeAll(); });
  nav.addEventListener('focusout', e => { if (e.relatedTarget && !nav.contains(e.relatedTarget)) closeAll(); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const b = tops.find(isOpen) || (isOpen(toggle) && toggle);
    if (b) { set(b, false); b.focus(); }
  });

  // ---------- Search ----------
  // To make another page searchable, add it here.
  const PAGES = ['experience.html', 'projects.html', 'credentials.html', 'publications.html',
    'press.html', 'service.html', 'offerings.html', 'hobbies.html'];
  // GitHub Pages also serves pages without the .html ending.
  const here = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') + '.html';
  const clean = s => s.replace(/\s+/g, ' ').trim();
  const fold = s => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

  // Gives each entry an id based on its heading, so results can link to it.
  function index(doc, page) {
    const entries = [];
    const pageTitle = clean(doc.querySelector('h1').textContent);
    doc.querySelectorAll('.item, .feature, .recipe, .skills > div').forEach(el => {
      const heading = el.querySelector('h2, h3');
      const section = el.closest('section');
      if (!heading || !section || section.hasAttribute('data-search-skip')) return;
      const title = clean(heading.textContent);
      if (!el.id) {
        const base = 'e-' + fold(title).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
        let id = base;
        for (let n = 2; doc.getElementById(id); n++) id = `${base}-${n}`;
        el.id = id;
      }
      const where = pageTitle + ' · ' + clean(section.querySelector('h2').textContent);
      entries.push({
        page, id: el.id, title,
        section: where,
        titleText: fold(title),
        text: fold(clean(where + ' ' + el.textContent)),
      });
    });
    return entries;
  }

  const local = index(document, here);
  // Go to the linked entry, opening the collapsed list it may be in.
  function reveal() {
    const el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!el) return;
    const details = el.closest('details');
    if (details) details.open = true;
    if (details || el.id.startsWith('e-')) el.scrollIntoView();
  }
  reveal();
  addEventListener('hashchange', reveal);

  let loading;
  const load = () => loading ??= Promise.all(PAGES.map(async page => {
    if (page === here) return local;
    try {
      const res = await fetch(page);
      if (!res.ok) return [];
      return index(new DOMParser().parseFromString(await res.text(), 'text/html'), page);
    } catch { return []; } // e.g. opened from disk: search this page only
  })).then(lists => lists.flat());

  const dialog = document.createElement('dialog');
  dialog.className = 'search';
  dialog.setAttribute('aria-label', 'Search this site');
  dialog.innerHTML = `
    <form role="search">
      <input type="search" placeholder="Search this site" aria-label="Search this site" autocomplete="off" autofocus>
      <button type="button">Close</button>
    </form>
    <p class="status" role="status"></p>
    <ul></ul>`;
  document.body.append(dialog);
  const input = dialog.querySelector('input');
  const status = dialog.querySelector('.status');
  const list = dialog.querySelector('ul');

  async function run() {
    const query = input.value;
    const words = fold(query).split(/\s+/).filter(Boolean);
    const all = await load();
    if (query !== input.value) return; // a newer keystroke took over
    list.replaceChildren();
    status.textContent = '';
    if (!words.length) return;
    const score = e => words.filter(w => e.titleText.includes(w)).length;
    const hits = all.filter(e => words.every(w => e.text.includes(w))).sort((a, b) => score(b) - score(a));
    status.textContent = hits.length ? `${hits.length} result${hits.length > 1 ? 's' : ''}` : 'No results';
    hits.forEach(e => {
      const a = document.createElement('a');
      a.href = (e.page === here ? '' : e.page) + '#' + encodeURIComponent(e.id);
      const where = document.createElement('small');
      where.textContent = e.section;
      a.append(e.title, where);
      const li = document.createElement('li');
      li.append(a);
      list.append(li);
    });
  }

  nav.querySelector('.search-btn').addEventListener('click', () => {
    closeAll(); dialog.showModal(); input.select(); load();
  });
  input.addEventListener('input', run);
  dialog.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    list.querySelector('a')?.click();
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target.closest('a')) dialog.close();
  });
})();
