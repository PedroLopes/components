// svg.js — small helpers for building drawings as SVG strings.
// All drawings use millimetres as user units, so they are to scale.

let counter = 0;
export const uid = (p = 'id') => `${p}${++counter}`;
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const r = x => Math.round(x * 1000) / 1000;

const MARK_FONT = `'DejaVu Sans Mono','Consolas','Menlo',ui-monospace,monospace`;

/** Font size that fits `text` inside maxW × maxH (monospace-ish estimate). */
export function fit(text, maxW, maxH, charW = 0.62) {
  return Math.max(0.05, Math.min(maxH, maxW / (Math.max(1, String(text).length) * charW)));
}

export function text(x, y, s, { size = 1, fill = 'currentColor', anchor = 'middle', weight = 600, cls = '', rotate = 0, font = MARK_FONT, spacing = 0 } = {}) {
  const t = rotate ? ` transform="rotate(${rotate} ${r(x)} ${r(y)})"` : '';
  const ls = spacing ? ` letter-spacing="${r(spacing)}"` : '';
  return `<text x="${r(x)}" y="${r(y)}" font-size="${r(size)}" fill="${fill}" text-anchor="${anchor}" dominant-baseline="central" font-family="${font}" font-weight="${weight}"${ls}${cls ? ` class="${cls}"` : ''}${t}>${esc(s)}</text>`;
}

/** UI label text inside a drawing (uses the page font, colored by CSS). */
export function label(x, y, s, size, { anchor = 'middle', cls = 'lbl', weight = 500 } = {}) {
  return text(x, y, s, { size, anchor, cls, weight, fill: 'currentColor', font: 'Barlow, system-ui, sans-serif' });
}

export function metalGradient(id, dir = 'v') {
  const [x2, y2] = dir === 'v' ? [0, 1] : [1, 0];
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">
    <stop offset="0" stop-color="#f3f4f6"/><stop offset=".42" stop-color="#c3c7cc"/>
    <stop offset=".58" stop-color="#959aa1"/><stop offset="1" stop-color="#d8dbdf"/></linearGradient>`;
}

/** Highlight/shadow overlay to make a flat shape read as a cylinder. */
export function cylinderShade(id, dir = 'v', strength = 1) {
  const [x2, y2] = dir === 'v' ? [0, 1] : [1, 0];
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">
    <stop offset="0" stop-color="#000" stop-opacity="${0.18 * strength}"/>
    <stop offset=".22" stop-color="#fff" stop-opacity="${0.42 * strength}"/>
    <stop offset=".42" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".72" stop-color="#000" stop-opacity="${0.08 * strength}"/>
    <stop offset="1" stop-color="#000" stop-opacity="${0.38 * strength}"/></linearGradient>`;
}

export function radialMetal(id) {
  return `<radialGradient id="${id}" cx=".38" cy=".34" r=".75">
    <stop offset="0" stop-color="#fbfbfc"/><stop offset=".55" stop-color="#c8ccd1"/><stop offset="1" stop-color="#8f949b"/></radialGradient>`;
}

/** Breadboard surface: holes on the real 2.54 mm (0.1") pitch. */
function breadboard(w, h) {
  const id = uid('bb');
  const p = 2.54, hole = 0.95;
  return {
    defs: `<pattern id="${id}" width="${p}" height="${p}" patternUnits="userSpaceOnUse" x="${r((w / 2) % p - p / 2)}" y="${r((h / 2) % p - p / 2)}">
      <rect x="${r((p - hole) / 2)}" y="${r((p - hole) / 2)}" width="${hole}" height="${hole}" rx="0.12" class="bb-hole"/></pattern>`,
    fill: `<rect width="${r(w)}" height="${r(h)}" class="bb-board"/><rect width="${r(w)}" height="${r(h)}" fill="url(#${id})"/>`,
    caption: 'Breadboard holes are 2.54 mm (0.1″) apart.',
  };
}

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10];
/** PCB surface: solder mask with a silkscreen-style mm grid. */
function pcb(w, h) {
  const id = uid('pcb');
  const minor = STEPS.find(s => s >= w / 32) || 10;
  const major = minor * 5;
  const sw = w / 900;
  return {
    defs: `<pattern id="${id}a" width="${minor}" height="${minor}" patternUnits="userSpaceOnUse"><path d="M${minor} 0H0V${minor}" fill="none" class="pcb-grid" stroke-width="${r(sw)}"/></pattern>
      <pattern id="${id}b" width="${major}" height="${major}" patternUnits="userSpaceOnUse"><rect width="${major}" height="${major}" fill="url(#${id}a)"/><path d="M${major} 0H0V${major}" fill="none" class="pcb-grid-major" stroke-width="${r(sw * 2)}"/></pattern>`,
    fill: `<rect width="${r(w)}" height="${r(h)}" class="pcb-board"/><rect width="${r(w)}" height="${r(h)}" fill="url(#${id}b)"/>`,
    caption: `Grid squares are ${minor} mm.`,
  };
}

/**
 * Wrap drawing content in an <svg> on a surface.
 * Returns { svg, caption } so the caller can print the scale under the figure.
 */
export function drawing(w, h, { surface = 'bb', defs = '', body = '', title = '', dim = false }) {
  const s = surface === 'pcb' ? pcb(w, h) : breadboard(w, h);
  const svg = `<svg class="drawing surface-${surface}${dim ? ' is-dim' : ''}" viewBox="0 0 ${r(w)} ${r(h)}" style="--vbw:${r(w)}" role="img" aria-label="${esc(title)}" xmlns="http://www.w3.org/2000/svg">
<defs>${s.defs}${defs}</defs>${s.fill}${body}</svg>`;
  return { svg, caption: s.caption };
}
