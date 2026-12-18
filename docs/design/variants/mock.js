// Design mock renderer shared by the three variants. Not production code.
// URL: index.html?screen=title|play
const LEVEL = {
  w: 6, h: 4,
  rows: ['..##A.', '.|....', '_...-.', 'B.##..'],
  targets: [[3, 2], [0, 3]],
  locked: [1],
  selected: [4, 0],
};

const ICONS = {
  back: '<path d="m15 18-6-6 6-6"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
  restart: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  hint: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  gem: '<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  ship: '<path d="M12 10.189V14"/><path d="M12 2v3"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-8.188-3.639a2 2 0 0 0-1.624 0L3 14a11.6 11.6 0 0 0 2.81 7.76"/><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
};
const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
const coin = () => `<span class="coin" aria-hidden="true"></span>`;

function orient(l) {
  const portrait = innerHeight > innerWidth;
  if (!portrait) return { ...l, t: (x, y) => [x, y] };
  const rows = [];
  for (let x = 0; x < l.w; x++) {
    let r = '';
    for (let y = 0; y < l.h; y++) { const c = l.rows[y][x]; r += c === '-' ? '|' : c === '|' ? '-' : c; }
    rows.push(r);
  }
  return { w: l.h, h: l.w, rows, targets: l.targets.map(([x, y]) => [y, x]), locked: l.locked, selected: [l.selected[1], l.selected[0]], t: (x, y) => [y, x] };
}

function board(l0, opts = {}) {
  const l = orient(l0);
  const cells = [];
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    const ch = l.rows[y][x];
    const ti = l.targets.findIndex(([tx, ty]) => tx === x && ty === y);
    let inner = '';
    if (ch === '#') { cells.push(`<div class="cell wall"></div>`); continue; }
    if (ch === '_') { cells.push(`<div class="cell gap">${inner}</div>`); continue; }
    let cls = 'tile';
    if (ch === '-') cls += ' rail-h';
    if (ch === '|') cls += ' rail-v';
    if (ch >= 'A' && ch <= 'C') {
      const k = ch.charCodeAt(0) - 65;
      cls += ` cargo c${k}`;
      if (l.locked.includes(k) && ti === k) cls += ' locked';
      if (!opts.noSelect && l.selected[0] === x && l.selected[1] === y) cls += ' selected';
    }
    const lockMark = cls.includes('locked') ? `<b class="lockmark">${icon('lock')}</b>` : '';
    cells.push(`<div class="cell">${inner}<div class="${cls}"><span class="face"></span>${lockMark}</div></div>`);
  }
  const pads = l.targets.map(([x, y], k) => (l.locked.includes(k) ? '' : `<i class="pad c${k}" style="--x:${x};--y:${y}"><b></b></i>`)).join('');
  const [sx, sy] = l.selected;
  const arrows = opts.noSelect ? '' : ['up', 'down', 'left', 'right'].map((d) => `<span class="arrow ${d}" style="--x:${sx};--y:${sy}">${icon('chev')}</span>`).join('');
  return `<div class="tray" style="--w:${l.w};--h:${l.h}"><div class="grid">${cells.join('')}</div>${pads}${arrows}</div>`;
}

function playScreen() {
  return `
  <main class="screen play">
    <header class="topbar">
      <button class="iconbtn" aria-label="Back">${icon('back')}</button>
      <div class="lvl"><span class="kicker">Chapter 2 · Passages</span><span class="lvlname">Level 23</span></div>
      <div class="pill coins">${coin()}<b>140</b></div>
    </header>
    <section class="hud">
      <div class="stat"><span class="k">Moves</span><b>14</b></div>
      <div class="stars" aria-label="3 stars at 29 moves"><i class="on"></i><i class="on"></i><i class="on"></i><span class="k">≤ 29</span></div>
      <div class="stat"><span class="k">Cargo</span><b>1/2</b></div>
    </section>
    <section class="stage">${board(LEVEL)}</section>
    <footer class="controls">
      <button class="ctl">${icon('undo')}<span>Undo</span></button>
      <button class="ctl">${icon('restart')}<span>Restart</span></button>
      <button class="ctl hint">${icon('hint')}<span>Hint</span><em>${coin()}20</em></button>
    </footer>
  </main>`;
}

function titleScreen() {
  return `
  <main class="screen title">
    <header class="topbar">
      <div class="pill coins">${coin()}<b>140</b></div>
      <span class="grow"></span>
      <button class="iconbtn" aria-label="Collection">${icon('gem')}</button>
      <button class="iconbtn" aria-label="Settings">${icon('settings')}</button>
    </header>
    <section class="hero">
      <h1 class="logo"><span>Lock</span><span>stone</span></h1>
      <p class="tag">Slide. Deliver. Lock it in.</p>
    </section>
    <section class="stage">${board(LEVEL, { noSelect: true })}</section>
    <nav class="menu">
      <button class="primary">${icon('play')}<span><b>Continue</b><small>Level 23 · Passages</small></span></button>
      <div class="row">
        <button class="secondary">${icon('calendar')}<span><b>Daily</b><small>${icon('flame', 'tiny')} 4 days</small></span></button>
        <button class="secondary">${icon('ship')}<span><b>Docks</b><small>${icon('lock', 'tiny')} Level 30</small></span></button>
        <button class="secondary">${icon('grid')}<span><b>Levels</b><small>34 ★</small></span></button>
      </div>
    </nav>
  </main>`;
}

const screen = new URLSearchParams(location.search).get('screen') ?? 'play';
document.getElementById('root').innerHTML = screen === 'title' ? titleScreen() : playScreen();
document.body.classList.toggle('portrait', innerHeight > innerWidth);

function fit() {
  for (const tray of document.querySelectorAll('.tray')) {
    const stage = tray.parentElement.getBoundingClientRect();
    const w = +tray.style.getPropertyValue('--w'), h = +tray.style.getPropertyValue('--h');
    const pad = parseFloat(getComputedStyle(tray).getPropertyValue('--pad')) || 16;
    const cell = Math.floor(Math.min((stage.width - pad * 2) / w, (stage.height - pad * 2) / h, 150));
    tray.style.setProperty('--cell', cell + 'px');
  }
}
fit();
addEventListener('resize', fit);
