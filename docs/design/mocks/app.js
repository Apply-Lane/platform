/* Apply Lane · shell compartido de los mocks: íconos inline, sidebar colapsable, topbar de vidrio, menú de cuenta con
   toggle de modo, data-href, aviso de alto a la galería. Se carga en <head>; el shell se arma en DOMContentLoaded. */
(function () {
  const Q = new URLSearchParams(location.search);
  const html = document.documentElement;
  if (Q.get('tema') === 'claro') html.dataset.theme = 'light';

  /* Íconos: paths aproximados de Phosphor (trazo regular 1,75), currentColor. */
  const P = {
    house: '<path d="M3.5 11.5 12 4l8.5 7.5V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    briefcase: '<path d="M4 7h16v12H4zM9 7V5h6v2M4 12h16"/>',
    kanban: '<path d="M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v6h-4z"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4h4M12 8v4l3 2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    menu: '<path d="M4 6h16M4 12h10M4 18h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
    chart: '<path d="M4 19V5M4 19h16M7 15l4-5 3 3 5-6"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M4 19h16"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    pencil: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="m12.5 7.5 4 4"/>',
    caret: '<path d="m6 9 6 6 6-6"/>',
    caretRight: '<path d="m9 6 6 6-6 6"/>',
    dots: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 13v6H5V6h6"/>',
    warning: '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4M12 17.5h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.7 1.8 1.8.7-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z"/>',
    pdf: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 17v-5h2a1.5 1.5 0 0 1 0 3H9"/>',
    upload: '<path d="M12 16V5M7 10l5-5 5 5M4 19h16"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    key: '<circle cx="8" cy="14" r="4"/><path d="m11 11 9-9M17 5l2 2M14 8l2 2"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5h10"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4h-4"/>',
    arrowLeft: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    drag: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    paste: '<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M9 5V3h6v2"/>',
    database: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
    sort: '<path d="m8 9 4-4 4 4M8 15l4 4 4-4"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14M12 17h.01"/>'
  };
  const icon = (name, cls) => `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.info}</svg>`;
  const logo = (size) => `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:${size || 32}px;height:${size || 32}px"><path d="M26 76 L50 22 L74 70 C79 80 68 86 60 78 L56 73"/></svg>`;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const AL = window.AL || (window.AL = {});
  Object.assign(AL, { Q, icon, logo, esc, P });

  /* Mantiene el modo claro al navegar entre pantallas: agrega ?tema=claro a los links internos. */
  function withTheme(href) {
    if (!href || /^(https?:|#|mailto:)/.test(href)) return href;
    if (html.dataset.theme !== 'light') return href;
    if (/[?&]tema=/.test(href)) return href;
    const [path, hash] = href.split('#');
    return path + (path.includes('?') ? '&' : '?') + 'tema=claro' + (hash ? '#' + hash : '');
  }
  AL.href = withTheme;

  function setTheme(t) {
    html.dataset.theme = t;
    document.querySelectorAll('[data-switch-theme]').forEach((s) => s.setAttribute('aria-checked', String(t === 'dark')));
    document.querySelectorAll('[data-theme-label]').forEach((s) => (s.textContent = t === 'dark' ? 'Modo oscuro' : 'Modo claro'));
  }

  function buildShell() {
    const body = document.body;
    if (!body.classList.contains('shell')) return;
    const page = document.getElementById('page');
    const act = document.getElementById('act');
    const active = body.dataset.active || '';
    const u = AL.user;
    const llmOff = body.dataset.llm === 'off';
    const navHtml = AL.nav.map((n) => `<a href="${withTheme(n.href)}"${n.id === active ? ' aria-current="page"' : ''} ${body.classList.contains('m') ? '' : `title="${esc(n.label)}"`}>${icon(n.icon)}<span>${esc(n.label)}</span>${n.count != null && !body.dataset.empty ? `<b class="count num">${n.count}</b>` : ''}</a>`).join('');
    const sidebar = document.createElement('aside');
    sidebar.className = 'sidebar';
    sidebar.innerHTML = `
      <a class="brand" href="${withTheme('d-postulaciones.html')}" aria-label="Apply Lane, inicio">${logo(32)}<span class="name">Apply Lane</span></a>
      <nav class="nav" aria-label="Principal">${navHtml}</nav>
      <div class="user"><span class="avatar">${esc(u.initials)}</span><span class="meta"><span class="body-5">${esc(u.name)}</span><span class="caption-5 muted"><i class="llm-dot${llmOff ? ' off' : ''}"></i>${llmOff ? 'LLM sin configurar' : esc(u.llm.provider) + ' · ' + esc(u.llm.status)}</span></span></div>`;

    const content = document.createElement('div');
    content.className = 'content';
    const topwrap = document.createElement('div');
    topwrap.className = 'topwrap';
    topwrap.innerHTML = `
      <div class="topbar glass">
        <button class="iconbtn ghost" type="button" aria-label="${body.classList.contains('m') ? 'Abrir menú' : 'Colapsar sidebar'}" data-toggle-rail>${icon('menu')}</button>
        <span class="mtitle">${esc(body.dataset.title || 'Apply Lane')}</span>
        <label class="search"><span class="sr-only">Buscar</span>${icon('search')}<input type="search" placeholder="Buscar CVs, ofertas o postulaciones"><kbd>⌘K</kbd></label>
        <span class="chip tag samplechip" title="${esc(AL.sample)}">${icon('info')}Datos de ejemplo</span>
        <span id="actslot"></span>
        <button class="iconbtn" type="button" aria-label="Cuenta" aria-haspopup="menu" aria-expanded="false" data-toggle-menu><span class="avatar sm">${esc(u.initials)}</span></button>
      </div>
      <div class="menu glass" role="menu" aria-label="Cuenta" hidden>
        <div class="who"><span class="avatar">${esc(u.initials)}</span><span class="meta"><span class="body-5 ellipsis">${esc(u.name)}</span><span class="caption-5 muted ellipsis">${esc(u.email)}</span></span></div>
        <a href="${withTheme('d-cuenta.html')}" role="menuitem">${icon('user')}Mi cuenta</a>
        <div class="item" role="menuitemcheckbox" aria-checked="${html.dataset.theme === 'light' ? 'false' : 'true'}">${icon('moon')}<span data-theme-label>${html.dataset.theme === 'light' ? 'Modo claro' : 'Modo oscuro'}</span><button class="switch" type="button" role="switch" aria-checked="${html.dataset.theme === 'light' ? 'false' : 'true'}" aria-label="Modo oscuro" data-switch-theme></button></div>
        <a href="${withTheme('d-cuenta.html?vista=metricas')}" role="menuitem">${icon('chart')}Métricas</a>
        <a href="${withTheme('d-cuenta.html#exportar')}" role="menuitem">${icon('download')}Exportar datos</a>
        <hr>
        <a href="${withTheme('d-cuenta.html?vista=llm')}" role="menuitem">${icon('cpu')}${llmOff ? 'LLM: sin configurar · configurar' : 'LLM: ' + esc(u.llm.provider) + ' · cambiar'}</a>
      </div>`;
    content.appendChild(topwrap);

    if (body.dataset.title) {
      const head = document.createElement('header');
      head.className = 'pagehead';
      const crumbs = body.dataset.crumbs ? `<div class="crumbs caption-5">${body.dataset.crumbs.split('|').map((c, i, a) => i < a.length - 1 ? `<a href="${withTheme(c.split('=')[1] || '#')}">${esc(c.split('=')[0])}</a>${icon('caretRight')}` : `<span>${esc(c)}</span>`).join('')}</div>` : '';
      head.innerHTML = `<div class="titles">${crumbs}<h1 class="heading-3">${esc(body.dataset.title)}</h1>${body.dataset.sub ? `<p class="body-6">${esc(body.dataset.sub)}</p>` : ''}</div><div class="row" id="headact"></div>`;
      content.appendChild(head);
    }
    content.appendChild(page);
    if (act) {
      act.classList.add('row', 'nowrap');
      content.querySelector('#actslot').replaceWith(act);
    }
    const headact = content.querySelector('#headact');
    const hact = document.getElementById('headact-src');
    if (headact && hact) { headact.replaceWith(hact); hact.id = 'headact'; hact.classList.add('row'); }
    else if (headact) headact.remove();

    body.prepend(content);
    body.prepend(sidebar);
    if (body.classList.contains('m')) {
      const scrim = document.createElement('div');
      scrim.className = 'drawer-scrim';
      scrim.addEventListener('click', () => body.classList.remove('drawer'));
      body.appendChild(scrim);
    }
    if (Q.get('rail') === '1') body.classList.add('rail');
    if (Q.get('menu') === '1') { const m = content.querySelector('.menu'); m.hidden = false; content.querySelector('[data-toggle-menu]').setAttribute('aria-expanded', 'true'); }
  }

  function wire() {
    const body = document.body;
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-toggle-rail], [data-toggle-menu], [data-switch-theme], [data-href], [data-toggle], [data-close], a[href]');
      if (!t) return;
      if (t.matches('[data-toggle-rail]')) {
        if (body.classList.contains('m')) body.classList.toggle('drawer'); else body.classList.toggle('rail');
        return;
      }
      if (t.matches('[data-toggle-menu]')) {
        const m = document.querySelector('.menu');
        m.hidden = !m.hidden;
        t.setAttribute('aria-expanded', String(!m.hidden));
        return;
      }
      if (t.matches('[data-switch-theme]')) { setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'); return; }
      if (t.matches('[data-toggle]')) {
        const el = document.querySelector(t.dataset.toggle);
        if (el) { el.hidden = !el.hidden; t.setAttribute('aria-expanded', String(!el.hidden)); }
        return;
      }
      if (t.matches('[data-close]')) {
        const el = t.closest(t.dataset.close || '.panel, .scrim');
        if (el) el.remove();
        return;
      }
      if (t.matches('[data-href]')) { location.href = withTheme(t.dataset.href); return; }
      if (t.matches('a[href]') && !t.closest('.nav, .menu')) {
        const h = t.getAttribute('href');
        const nh = withTheme(h);
        if (nh !== h) { e.preventDefault(); location.href = nh; }
      }
    });
    document.addEventListener('click', (e) => {
      const m = document.querySelector('.menu');
      if (m && !m.hidden && !e.target.closest('.menu, [data-toggle-menu]')) { m.hidden = true; const b = document.querySelector('[data-toggle-menu]'); if (b) b.setAttribute('aria-expanded', 'false'); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { const m = document.querySelector('.menu'); if (m) m.hidden = true; document.querySelectorAll('.panel[data-dismiss], .scrim[data-dismiss]').forEach((p) => p.remove()); body.classList.remove('drawer'); }
    });
    document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
  }

  /* Avisa su alto a la galería (index.html) para los frames en modo ?full=1 */
  function report() {
    if (window.parent === window) return;
    const h = Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
    window.parent.postMessage({ type: 'al:height', height: h, href: location.href }, '*');
  }
  AL.report = report;

  document.addEventListener('DOMContentLoaded', () => {
    buildShell();
    if (typeof AL.render === 'function') AL.render();
    wire();
    document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
    report();
    if ('ResizeObserver' in window) new ResizeObserver(report).observe(document.documentElement);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(report);
  });
  window.addEventListener('load', () => { report(); setTimeout(report, 400); setTimeout(report, 1200); });
})();
