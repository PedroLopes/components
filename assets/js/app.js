// app.js — routing and page assembly. Everything runs in the browser; no API calls.
import { parseResistance, parseCapacitance } from './parse.js';
import { resistorPage, sampleResistorSVG } from './resistor.js';
import { capacitorPage, unitlessHelp } from './capacitor.js';
import { setHashMode, isHashMode, href, link, esc } from './ui.js';

const TYPES = {
  resistor: 'resistor', resistors: 'resistor', res: 'resistor', r: 'resistor',
  capacitor: 'capacitor', capacitors: 'capacitor', cap: 'capacitor', caps: 'capacitor', c: 'capacitor',
};
const EXAMPLES = {
  resistor: ['100', '4k7', '100K', '100M', '0R47', '49.9k', '1M5', '0'],
  capacitor: ['100u', '100n', '22p', '4u7/50V', '1000u/16V', '10n', '4.7p', '2200u/6V3'],
};

const app = document.getElementById('app');
const form = document.getElementById('lookup');
const input = document.getElementById('lookup-value');
const typeButtons = [...document.querySelectorAll('[data-type]')];
let currentType = 'resistor';

// ---------------------------------------------------------------- routing

function routeParts() {
  const raw = location.hash.startsWith('#/') ? location.hash.slice(1) : location.pathname;
  return raw.split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p); } catch { return p; } })
    .filter(p => p !== 'index.html');
}

function navigate(path) {
  if (isHashMode()) location.hash = path;
  else { history.pushState(null, '', path); render(); }
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- views

function setType(t) {
  currentType = t;
  typeButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.type === t)));
  input.placeholder = t === 'resistor' ? '4k7, 100K, 0R47' : '100u, 4n7, 22p 50V';
}

function exampleList(type) {
  return `<ul class="examples">${EXAMPLES[type].map(e => `<li>${link(`/${type}/${e}`, `/${type}/${esc(e)}`)}</li>`).join('')}</ul>`;
}

function landing() {
  document.title = 'components.plopes.org';
  app.innerHTML = `
<section class="landing">
  <h1 class="landing-title">Look up a part by its value.</h1>
  <p class="lede">Type a value into the address and see the through-hole and surface-mount versions side by side, with the markings explained.</p>
  <p class="url-demo"><span>components.plopes.org</span><span class="seg">/resistor</span><span class="seg seg-val">/4k7</span></p>
  <div class="landing-figure">${sampleResistorSVG(4700)}</div>
  <div class="landing-grid">
    <div>
      <h2>Resistors</h2>
      <p>Ohms by default. Use k, M or G, or put the letter where the decimal point goes: 4k7 is 4.7 kΩ, 0R47 is 0.47 Ω. Add a tolerance at the end if you like: /1%.</p>
      ${exampleList('resistor')}
    </div>
    <div>
      <h2>Capacitors</h2>
      <p>Always give a unit: p, n, u (or µ), m. 4n7 is 4.7 nF. Add a voltage at the end to see parts with that rating: /16V or /6V3.</p>
      ${exampleList('capacitor')}
    </div>
  </div>
</section>`;
}

function typeIntro(type) {
  document.title = `${type}s — components.plopes.org`;
  setType(type);
  app.innerHTML = `<section class="landing"><h1 class="landing-title">Which ${type}?</h1>
    <p class="lede">Add a value to the address, or type it in the box above. Some to try:</p>${exampleList(type)}</section>`;
}

function errorView(title, html) {
  document.title = `${title} — components.plopes.org`;
  app.innerHTML = `<section class="landing error"><h1 class="landing-title">${esc(title)}</h1>${html}</section>`;
}

function componentView(page) {
  document.title = `${page.title} — components.plopes.org`;
  app.innerHTML = `
<section class="hero">
  <h1 class="hl">${page.headline}</h1>
  <div class="facts">${page.facts}</div>
  <div class="scale" role="group" aria-label="Drawing size">
    <span>Drawings</span>
    <button type="button" data-scale="fit" aria-pressed="${!document.body.classList.contains('realsize')}">Fit to column</button>
    <button type="button" data-scale="real" aria-pressed="${document.body.classList.contains('realsize')}">About actual size</button>
  </div>
</section>
<div class="split">${page.tht}${page.smt}</div>
${page.reference}`;
}

function render() {
  const [t, value, extra] = routeParts();
  if (!t) { landing(); return; }
  const type = TYPES[t.toLowerCase()];
  if (!type) {
    errorView(`No page for “${t}”`, `<p class="lede">This site knows resistors and capacitors so far. Try one of these:</p>${exampleList('resistor')}${exampleList('capacitor')}`);
    return;
  }
  setType(type);
  if (!value) { typeIntro(type); return; }
  input.value = extra ? `${value} ${extra}` : value;

  if (type === 'resistor') {
    const p = parseResistance(value);
    if (!p.ok) {
      errorView(p.error, `<p class="lede">Write ohms like 470, 4k7, 4.7k, 100K, 1M5 or 0R47.</p>${exampleList('resistor')}`);
      return;
    }
    componentView(resistorPage(p, extra));
  } else {
    const p = parseCapacitance(value);
    if (!p.ok) {
      errorView(p.error, p.unitless ? unitlessHelp(p) : `<p class="lede">Write capacitance like 22p, 4n7, 100n, 4.7u or 1000uF.</p>${exampleList('capacitor')}`);
      return;
    }
    componentView(capacitorPage(p, extra));
  }
}

// ---------------------------------------------------------------- events

document.addEventListener('click', e => {
  const a = e.target.closest('a[data-nav]');
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
    e.preventDefault();
    const path = a.getAttribute('href').replace(/^\/#/, '');
    navigate(path);
    return;
  }
  const s = e.target.closest('[data-scale]');
  if (s) {
    document.body.classList.toggle('realsize', s.dataset.scale === 'real');
    document.querySelectorAll('[data-scale]').forEach(b => b.setAttribute('aria-pressed', String(b === s)));
  }
});

typeButtons.forEach(b => b.addEventListener('click', () => { setType(b.dataset.type); input.focus(); }));

form.addEventListener('submit', e => {
  e.preventDefault();
  let q = input.value.trim();
  if (!q) return;
  let type = currentType;
  const words = q.split(/[\s/]+/).filter(Boolean);
  if (TYPES[words[0].toLowerCase()] && words.length > 1) { type = TYPES[words.shift().toLowerCase()]; }
  const path = `/${type}/${words.slice(0, 2).map(encodeURIComponent).join('/')}`;
  navigate(path);
});

window.addEventListener('popstate', render);
window.addEventListener('hashchange', render);

// Hash URLs (/#/resistor/100) work on any static server; real paths need the
// .htaccess fallback. Stay in whichever mode the page was opened with.
setHashMode(location.hash.startsWith('#/') || location.protocol === 'file:');
document.getElementById('home').setAttribute('href', href('/'));
render();
