// ui.js — HTML building blocks shared by the resistor and capacitor pages.
import { esc } from './svg.js';
export { esc };

// Routing mode: real paths (/resistor/100) need the server fallback;
// hash URLs (/#/resistor/100) work on any static server.
let hashMode = false;
export const setHashMode = b => { hashMode = b; };
export const isHashMode = () => hashMode;
export const href = path => (hashMode ? `/#${path}` : path);
export const link = (path, html, cls = '') =>
  `<a href="${esc(href(path))}" data-nav${cls ? ` class="${cls}"` : ''}>${html}</a>`;

export const LEVELS = {
  common:   { order: 0, text: 'Common',      cls: 'lv-common' },
  uncommon: { order: 1, text: 'Less common', cls: 'lv-uncommon' },
  rare:     { order: 2, text: 'Specialty',   cls: 'lv-rare' },
  none:     { order: 3, text: 'Not made',    cls: 'lv-none' },
};

/** Combine [level, reason] pairs, keeping the worst one (and its reason). */
export function worst(...pairs) {
  return pairs.filter(Boolean).reduce((a, b) => (LEVELS[b[0]].order > LEVELS[a[0]].order ? b : a), ['common', '']);
}

export const swatch = (hex, name = '') =>
  hex ? `<span class="sw" style="--c:${hex}" aria-hidden="true"></span>`
      : `<span class="sw sw-none" aria-hidden="true" title="${esc(name)}"></span>`;

export function searchLinks(query) {
  const q = encodeURIComponent(query);
  return `<p class="find">Search for “${esc(query)}” at
    <a href="https://www.digikey.com/en/products/result?keywords=${q}" target="_blank" rel="noopener">Digi-Key</a>,
    <a href="https://www.mouser.com/c/?q=${q}" target="_blank" rel="noopener">Mouser</a> or
    <a href="https://www.lcsc.com/search?q=${q}" target="_blank" rel="noopener">LCSC</a>.</p>`;
}

/**
 * One component on a pane.
 * fig: { svg, caption } from svg.drawing()
 */
export function part({ title, size = '', level = ['common', ''], fig, read = '', notes = [], search = '' }) {
  const [lv, why] = level;
  const L = LEVELS[lv];
  return `<section class="part${lv === 'none' ? ' part-none' : ''}">
  <header class="part-head">
    <h3>${title}</h3>
    <span class="avail ${L.cls}">${L.text}</span>
  </header>
  ${size ? `<p class="part-size">${size}</p>` : ''}
  ${fig ? `<figure class="fig">${fig.svg}<figcaption>${esc(fig.caption)}</figcaption></figure>` : ''}
  ${why ? `<p class="avail-why ${L.cls}">${why}</p>` : ''}
  ${read}
  ${notes.length ? `<ul class="notes">${notes.map(n => `<li>${n}</li>`).join('')}</ul>` : ''}
  ${search && lv !== 'none' ? searchLinks(search) : ''}
</section>`;
}

export function paneHTML(kind, partsHTML) {
  const t = kind === 'tht'
    ? ['Through-hole', 'THT', 'Leads go through holes in the board. Easy to handle, breadboard-friendly.']
    : ['Surface-mount', 'SMT', 'Soldered onto pads on the board surface. Tiny, and often unmarked.'];
  return `<div class="pane pane-${kind}">
  <header class="pane-head"><h2>${t[0]} <abbr>${t[1]}</abbr></h2><p>${t[2]}</p></header>
  ${partsHTML}
</div>`;
}

/** Split "100 Ω" into number + unit for the headline. */
export function headline(formatted) {
  const i = formatted.lastIndexOf(' ');
  return `<span class="hl-num">${esc(formatted.slice(0, i))}</span><span class="hl-unit">${esc(formatted.slice(i + 1))}</span>`;
}

export const sup = n => `10<sup>${n}</sup>`;
