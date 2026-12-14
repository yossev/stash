// Stash — colour themes. Each theme sets the CSS variables in app.css; extra per-theme touches live in app.css under [data-theme].

const base = {
  stroke: 'rgba(255, 255, 255, 0.07)', text: '#fff', 'text-2': 'rgba(255, 255, 255, 0.55)', 'text-3': 'rgba(255, 255, 255, 0.32)',
  'on-accent': '#fff', glow: '1', font: 'ui-rounded, "SF Pro Rounded", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
};

export const THEMES = {
  stash:    { name: 'Stash',        emoji: '💜', bg: '#09090e', surface: '#17171f', 'surface-hi': '#21212b', accent: '#6b66ff', 'accent-2': '#00c7ff', pos: '#33db8c', neg: '#ff5c66' },
  neon:     { name: 'Cyberpunk',    emoji: '🌆', bg: '#07040f', surface: '#130b22', 'surface-hi': '#1e1133', accent: '#ff2a6d', 'accent-2': '#05d9e8', pos: '#00ff9f', neg: '#ff4d4d',
              stroke: 'rgba(255, 42, 109, 0.16)', text: '#f4f0ff', 'text-2': 'rgba(214, 200, 255, 0.62)', 'text-3': 'rgba(214, 200, 255, 0.34)' },
  harvest:  { name: 'Cozy Farm',    emoji: '🌾', bg: '#1b140d', surface: '#2a1f14', 'surface-hi': '#3a2b1b', accent: '#6abe30', 'accent-2': '#f6c344', pos: '#8bd14b', neg: '#e4572e',
              stroke: 'rgba(255, 220, 160, 0.10)', text: '#fff6e5', 'text-2': 'rgba(255, 236, 200, 0.6)', 'text-3': 'rgba(255, 236, 200, 0.34)', 'on-accent': '#1b140d' },
  matte:    { name: 'Matte Bat',    emoji: '🦇', bg: '#0a0a0b', surface: '#141416', 'surface-hi': '#1d1d20', accent: '#f2c230', 'accent-2': '#e0b422', pos: '#8fc98f', neg: '#d9534f',
              stroke: 'rgba(255, 255, 255, 0.06)', text: '#ededed', 'text-2': 'rgba(237, 237, 237, 0.5)', 'text-3': 'rgba(237, 237, 237, 0.28)', 'on-accent': '#0a0a0b', glow: '0' },
  synth:    { name: 'Synthwave',    emoji: '🌅', bg: '#12081c', surface: '#1e1030', 'surface-hi': '#2a1742', accent: '#ff3cac', 'accent-2': '#ffb347', pos: '#4dffb5', neg: '#ff4f6d' },
  ocean:    { name: 'Deep Ocean',   emoji: '🌊', bg: '#03111a', surface: '#0a1f2c', 'surface-hi': '#12303f', accent: '#0096c7', 'accent-2': '#48e5c2', pos: '#3ddc97', neg: '#ff6b6b' },
  forest:   { name: 'Forest',       emoji: '🌲', bg: '#0a120d', surface: '#131f17', 'surface-hi': '#1c2c21', accent: '#3fa86b', 'accent-2': '#a7d676', pos: '#7ddc8a', neg: '#e86a5a', 'on-accent': '#06140b' },
  ember:    { name: 'Ember',        emoji: '🔥', bg: '#120907', surface: '#1f1210', 'surface-hi': '#2c1916', accent: '#ff4e1f', 'accent-2': '#ffb627', pos: '#5ed38a', neg: '#ff3b3b' },
  sakura:   { name: 'Sakura',       emoji: '🌸', bg: '#140c11', surface: '#22141c', 'surface-hi': '#2f1c27', accent: '#ff7aa2', 'accent-2': '#ffc1d6', pos: '#7dd8a6', neg: '#ff5d73', 'on-accent': '#2a0f1b' },
  frost:    { name: 'Frost',        emoji: '❄️', bg: '#070d16', surface: '#101a27', 'surface-hi': '#182536', accent: '#5aa9ff', 'accent-2': '#a8e6ff', pos: '#6ee7b7', neg: '#ff7a7a' },
  terminal: { name: 'Terminal',     emoji: '🖥️', bg: '#010702', surface: '#06140a', 'surface-hi': '#0b1f10', accent: '#00e83a', 'accent-2': '#7dff9e', pos: '#00ff41', neg: '#ff5555',
              stroke: 'rgba(0, 255, 65, 0.12)', text: '#c8ffd4', 'text-2': 'rgba(140, 255, 170, 0.58)', 'text-3': 'rgba(140, 255, 170, 0.3)', 'on-accent': '#001a07',
              font: 'ui-monospace, "SF Mono", Menlo, monospace' },
  lavender: { name: 'Lavender',     emoji: '🪻', bg: '#0f0b17', surface: '#1b1528', 'surface-hi': '#271e38', accent: '#b8a4ff', 'accent-2': '#f0b6ff', pos: '#86efac', neg: '#ff7b9c',
              text: '#f6f2ff', 'text-2': 'rgba(232, 222, 255, 0.6)', 'text-3': 'rgba(232, 222, 255, 0.32)', 'on-accent': '#1a1030' },
  mint:     { name: 'Fresh Mint',   emoji: '🍃', bg: '#06110f', surface: '#0e1f1c', 'surface-hi': '#162d29', accent: '#2dd4bf', 'accent-2': '#a7f3d0', pos: '#6ee7b7', neg: '#fb7185', 'on-accent': '#032420' },
  coffee:   { name: 'Coffee House', emoji: '☕', bg: '#120d0a', surface: '#201712', 'surface-hi': '#2d211a', accent: '#c8875a', 'accent-2': '#e9c79a', pos: '#9ccc65', neg: '#e57373',
              stroke: 'rgba(255, 225, 190, 0.08)', text: '#fbf1e6', 'text-2': 'rgba(245, 225, 205, 0.58)', 'text-3': 'rgba(245, 225, 205, 0.32)', 'on-accent': '#1d120b' },
  royal:    { name: 'Royal Gold',   emoji: '👑', bg: '#070b1a', surface: '#10172e', 'surface-hi': '#18213f', accent: '#e6c15a', 'accent-2': '#f6e3a1', pos: '#7ed6a4', neg: '#ff7a7a', 'on-accent': '#1a1405' },
  arcade:   { name: 'Arcade',       emoji: '🕹️', bg: '#0b0820', surface: '#160f36', 'surface-hi': '#21174d', accent: '#ffd60a', 'accent-2': '#3df2ff', pos: '#3dff8f', neg: '#ff3d6e', 'on-accent': '#150f00',
              stroke: 'rgba(61, 242, 255, 0.14)', font: 'ui-monospace, "SF Mono", Menlo, monospace' },
  aurora:   { name: 'Aurora',       emoji: '🌌', bg: '#040d12', surface: '#0b1a22', 'surface-hi': '#12262f', accent: '#4ade80', 'accent-2': '#a78bfa', pos: '#4ade80', neg: '#f87171', 'on-accent': '#04170c' },
  bloodmoon:{ name: 'Blood Moon',   emoji: '🌑', bg: '#0c0405', surface: '#1a0a0d', 'surface-hi': '#271015', accent: '#dc2626', 'accent-2': '#fb923c', pos: '#86c98a', neg: '#ff4d4d',
              stroke: 'rgba(255, 80, 80, 0.10)', text: '#fdeeee', 'text-2': 'rgba(255, 215, 215, 0.55)', 'text-3': 'rgba(255, 215, 215, 0.3)' },
  peach:    { name: 'Peach',        emoji: '🍑', bg: '#140d0c', surface: '#231715', 'surface-hi': '#31201d', accent: '#ff9e80', 'accent-2': '#ffd3b6', pos: '#8fd9a8', neg: '#ff6b81', 'on-accent': '#2a120b' },
  galaxy:   { name: 'Galaxy',       emoji: '🪐', bg: '#05030f', surface: '#100b24', 'surface-hi': '#1a1236', accent: '#7c3aed', 'accent-2': '#ec4899', pos: '#34d399', neg: '#fb7185' },
  mono:     { name: 'Monochrome',   emoji: '⚫', bg: '#000000', surface: '#111111', 'surface-hi': '#1c1c1c', accent: '#f2f2f2', 'accent-2': '#a3a3a3', pos: '#d4d4d4', neg: '#8a8a8a',
              stroke: 'rgba(255, 255, 255, 0.09)', 'on-accent': '#000', glow: '0' },
  rosegold: { name: 'Rose Gold',    emoji: '🌹', bg: '#120b0d', surface: '#20151a', 'surface-hi': '#2d1e24', accent: '#e8a598', 'accent-2': '#f5d0b9', pos: '#9bd8a8', neg: '#ff6f7d', 'on-accent': '#2a1310' },
  citrus:   { name: 'Citrus',       emoji: '🍋', bg: '#0e0f07', surface: '#1a1c0e', 'surface-hi': '#262914', accent: '#facc15', 'accent-2': '#a3e635', pos: '#a3e635', neg: '#fb7185', 'on-accent': '#1c1600' },
  jungle:   { name: 'Jungle',       emoji: '🦜', bg: '#04100a', surface: '#0b1d13', 'surface-hi': '#122a1c', accent: '#22c55e', 'accent-2': '#f97316', pos: '#4ade80', neg: '#f43f5e', 'on-accent': '#03160a' },
  desert:   { name: 'Desert Dune',  emoji: '🏜️', bg: '#140f09', surface: '#221a10', 'surface-hi': '#302517', accent: '#f4a259', 'accent-2': '#e9d8a6', pos: '#9cc58a', neg: '#e05d5d',
              text: '#fbf3e4', 'text-2': 'rgba(245, 230, 200, 0.58)', 'text-3': 'rgba(245, 230, 200, 0.32)', 'on-accent': '#24150a' },
  bubblegum:{ name: 'Bubblegum',    emoji: '🍬', bg: '#130a14', surface: '#221326', 'surface-hi': '#301b35', accent: '#ff7ad9', 'accent-2': '#7ad7ff', pos: '#7dffb3', neg: '#ff6b8b', 'on-accent': '#2a0a22' },
  matcha:   { name: 'Matcha',       emoji: '🍵', bg: '#0c0f0a', surface: '#171c13', 'surface-hi': '#22291b', accent: '#9bbf6a', 'accent-2': '#e3dcc2', pos: '#9bbf6a', neg: '#e07a6b',
              text: '#f1f4ea', 'text-2': 'rgba(225, 235, 210, 0.58)', 'text-3': 'rgba(225, 235, 210, 0.32)', 'on-accent': '#151d0b', glow: '0.5' },
  steel:    { name: 'Steel',        emoji: '⚙️', bg: '#0a0c0f', surface: '#14181d', 'surface-hi': '#1e242b', accent: '#7dd3fc', 'accent-2': '#94a3b8', pos: '#86efac', neg: '#fca5a5', 'on-accent': '#061a26', glow: '0.4' },
  toxic:    { name: 'Toxic',        emoji: '☢️', bg: '#070a04', surface: '#10160a', 'surface-hi': '#18210f', accent: '#b6ff00', 'accent-2': '#ffe600', pos: '#b6ff00', neg: '#ff4d6d', 'on-accent': '#121a00',
              stroke: 'rgba(182, 255, 0, 0.12)' },
  midnight: { name: 'Midnight',     emoji: '🌃', bg: '#030614', surface: '#0a1026', 'surface-hi': '#111a38', accent: '#3b82f6', 'accent-2': '#93c5fd', pos: '#34d399', neg: '#f87171' },
  autumn:   { name: 'Autumn',       emoji: '🍂', bg: '#120a06', surface: '#20130c', 'surface-hi': '#2d1c12', accent: '#ea580c', 'accent-2': '#fbbf24', pos: '#a3c76d', neg: '#ef4444', 'on-accent': '#1f0c02' },
};

const VARS = ['bg', 'surface', 'surface-hi', 'stroke', 'text', 'text-2', 'text-3', 'accent', 'accent-2', 'pos', 'neg', 'on-accent', 'glow', 'font'];

export const themeCss = id => {
  const t = { ...base, ...(THEMES[id] || THEMES.stash) };
  return `:root{${VARS.map(v => `--${v}:${t[v]}`).join(';')}}`;
};

export function applyTheme(id) {
  if (!THEMES[id]) id = 'stash';
  const css = themeCss(id);
  let el = document.getElementById('theme-vars');
  if (!el) { el = document.createElement('style'); el.id = 'theme-vars'; document.head.appendChild(el); }
  el.textContent = css;
  document.documentElement.dataset.theme = id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[id].bg);
  // Remembered separately so index.html can paint the right colours before the app loads.
  try { localStorage.setItem('stash-theme', JSON.stringify({ id, css })); } catch (e) { /* private mode */ }
}

// Colours the current theme uses, e.g. for confetti.
export const themeColors = () => {
  const cs = getComputedStyle(document.documentElement);
  return ['accent', 'accent-2', 'pos'].map(v => cs.getPropertyValue('--' + v).trim()).filter(Boolean);
};
