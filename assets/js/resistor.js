// resistor.js — color bands, SMD codes, drawings and the resistor page.
import {
  DIGIT_COLORS, GOLD, SILVER, PINK, multiplierColor, TOLERANCE_BANDS, TOL_LETTER_PCT,
  E96, EIA96_LETTER, EIA96_ALT, CHIP,
} from './data.js';
import { sig, fmtNum, fmtGrouped, formatOhms, rkmOhms, inSeries, nearestInSeries, parseTolerance, SERIES } from './parse.js';
import { uid, r, fit, text, label, metalGradient, cylinderShade, drawing } from './svg.js';
import { part, paneHTML, link, worst, swatch, headline, esc } from './ui.js';

const MULT_LABEL = { '-3': '0.001', '-2': '0.01', '-1': '0.1', 0: '1', 1: '10', 2: '100', 3: '1 k', 4: '10 k', 5: '100 k', 6: '1 M', 7: '10 M', 8: '100 M', 9: '1 G' };
const ORD = ['1st', '2nd', '3rd'];
const cap = s => s[0].toUpperCase() + s.slice(1);
const ascii = s => s.replace('Ω', 'ohm').replace('µ', 'u');
const multOhms = e => (e < 0 ? `${MULT_LABEL[e]} Ω` : formatOhms(10 ** e));

// ---------------------------------------------------------------- encoding

export function colorBands(value, nBands, tol) {
  if (value === 0) {
    return { zero: true, exact: true, shown: 0, bands: [{ role: 'Zero ohm', value: '0 Ω', color: DIGIT_COLORS[0] }] };
  }
  const s = sig(value, nBands - 2);
  const mul = multiplierColor(s.e);
  if (!mul) return { error: true, e: s.e };
  const tolEntry = TOLERANCE_BANDS.find(t => t.tol === tol);
  const bands = String(s.m).split('').map((d, i) => ({ role: `${ORD[i]} digit`, value: d, color: DIGIT_COLORS[+d] }));
  bands.push({ role: 'Multiplier', value: `×${MULT_LABEL[s.e]}`, color: mul });
  bands.push({ role: 'Tolerance', value: `±${tol} %`, color: tolEntry ? tolEntry.color : null });
  return { bands, exact: s.exact, shown: s.approx, m: s.m, e: s.e };
}

function rNotation(v, nd) {
  const s = sig(v, nd);
  return s.approx.toFixed(Math.max(0, -s.e)).replace(/^0\./, 'R').replace('.', 'R');
}
function zerosRead(m, e, v) {
  const z = e === 0 ? 'no zeros' : e === 1 ? '1 zero' : `${e} zeros`;
  return `${m}, then ${z}: ${formatOhms(v)}.`;
}

export function smd3(v) {
  if (v === 0) return { code: '000', read: '0 or 000 marks a 0 Ω jumper.' };
  const s = sig(v, 2);
  if (!s.exact) return { code: null, read: 'Not used: this value needs 3 significant digits.' };
  if (v < 10) return { code: rNotation(v, 2), read: `R is the decimal point: ${formatOhms(v)}.` };
  if (s.e > 9) return { code: null, read: 'Out of range.' };
  return { code: `${s.m}${s.e}`, read: zerosRead(s.m, s.e, v) };
}

export function smd4(v) {
  if (v === 0) return { code: '0', read: '0 or 000 marks a 0 Ω jumper.' };
  const s = sig(v, 3);
  if (!s.exact) return { code: null, read: 'Not used: this value needs more than 3 significant digits.' };
  if (v < 100) return { code: rNotation(v, 3), read: `R is the decimal point: ${formatOhms(v)}.` };
  if (s.e > 9) return { code: null, read: 'Out of range.' };
  return { code: `${s.m}${s.e}`, read: zerosRead(s.m, s.e, v) };
}

export function eia96(v) {
  if (v === 0) return { code: '0', read: 'Jumpers are marked 0.' };
  const s = sig(v, 3);
  if (!s.exact) return { code: null, read: 'Not used: needs more than 3 significant digits.' };
  const i = E96.indexOf(s.m);
  if (i < 0) return { code: null, read: `Not used: ${formatOhms(v)} isn’t in the E96 list. A ±1 % 0603 part in this value usually carries the 3-digit code instead (some makers add a bar under it).` };
  const L = EIA96_LETTER[s.e];
  if (!L) return { code: null, read: 'Not used: outside the EIA-96 multiplier letters.' };
  const n = String(i + 1).padStart(2, '0');
  const alt = EIA96_ALT[s.e] ? ` Some makers print ${EIA96_ALT[s.e]} instead of ${L}.` : '';
  return { code: n + L, read: `${n} is entry ${i + 1} of the E96 list, which is ${s.m}. ${L} means ×${MULT_LABEL[s.e]}: ${formatOhms(v)}.${alt}` };
}

// ---------------------------------------------------------------- drawings

function bodyPath(x0, x1, cy, rc, hm, cw) {
  const P = (x, y) => `${r(x)} ${r(y)}`;
  const e = 0.55;
  return [
    `M${P(x0 + e, cy - rc)}`, `L${P(x0 + cw - 0.35, cy - rc)}`,
    `C${P(x0 + cw, cy - rc)} ${P(x0 + cw, cy - hm)} ${P(x0 + cw + 0.4, cy - hm)}`,
    `L${P(x1 - cw - 0.4, cy - hm)}`,
    `C${P(x1 - cw, cy - hm)} ${P(x1 - cw, cy - rc)} ${P(x1 - cw + 0.35, cy - rc)}`,
    `L${P(x1 - e, cy - rc)}`, `A${e} ${rc} 0 0 1 ${P(x1 - e, cy + rc)}`,
    `L${P(x1 - cw + 0.35, cy + rc)}`,
    `C${P(x1 - cw, cy + rc)} ${P(x1 - cw, cy + hm)} ${P(x1 - cw - 0.4, cy + hm)}`,
    `L${P(x0 + cw + 0.4, cy + hm)}`,
    `C${P(x0 + cw, cy + hm)} ${P(x0 + cw, cy + rc)} ${P(x0 + cw - 0.35, cy + rc)}`,
    `L${P(x0 + e, cy + rc)}`, `A${e} ${rc} 0 0 1 ${P(x0 + e, cy - rc)}Z`,
  ].join(' ');
}

/** ¼ W axial resistor, leads cut to land on breadboard holes 10 rows apart. */
function drawAxial(enc, bodyHex, title, dim = false) {
  const W = 17.8, H = 7.6, cx = W / 2, cy = H / 2, k = 0.28, fs = 0.62;
  const L = 6.3, x0 = cx - L / 2, x1 = cx + L / 2, rc = 1.25, hm = 1.0, cw = 1.5, bw = 0.55;
  const id = { clip: uid('c'), shade: uid('s'), lead: uid('l') };
  const path = bodyPath(x0, x1, cy, rc, hm, cw);
  const n = enc.bands.length;
  const pos = enc.zero ? [L / 2 - bw / 2] : n === 4 ? [0.8, 1.65, 2.5, 4.75] : [0.7, 1.4, 2.1, 2.8, 4.85];
  const syms = enc.zero ? ['0'] : n === 4 ? ['1', '2', '×', '±'] : ['1', '2', '3', '×', '±'];

  let bands = '', labels = '';
  enc.bands.forEach((b, i) => {
    const x = x0 + pos[i];
    if (b.color) bands += `<rect x="${r(x)}" y="${r(cy - rc - 0.2)}" width="${bw}" height="${r(2 * rc + 0.4)}" fill="${b.color.hex}"/>`;
    else labels += `<rect x="${r(x)}" y="${r(cy - rc - 0.15)}" width="${bw}" height="${r(2 * rc + 0.3)}" fill="none" class="noband" stroke-width="${r(k * 0.18)}"/>`;
    labels += label(x + bw / 2, cy - rc - 0.72, syms[i], fs);
  });
  let arrow = '';
  if (!enc.zero) {
    const ay = cy + rc + 0.95;
    arrow = `<path d="M${r(x0)} ${r(ay)}h2.3" stroke="currentColor" stroke-width="${r(k * 0.45)}"/>
      <path d="M${r(x0 + 2.25)} ${r(ay - 0.3)}l0.55 0.3-0.55 0.3z" fill="currentColor"/>
      ${label(x0 - 0.35, ay, 'read', fs, { anchor: 'end' })}`;
  }
  const defs = `<clipPath id="${id.clip}"><path d="${path}"/></clipPath>${metalGradient(id.lead, 'v')}${cylinderShade(id.shade, 'v')}`;
  const body = `
  <rect x="${r(cx - 7.62)}" y="${r(cy - 0.29)}" width="15.24" height="0.58" rx="0.29" fill="url(#${id.lead})"/>
  <path d="${path}" fill="${bodyHex}"/>
  <g clip-path="url(#${id.clip})">${bands}<rect x="${r(x0 - 1)}" y="${r(cy - rc - 1)}" width="${r(L + 2)}" height="${r(2 * rc + 2)}" fill="url(#${id.shade})"/></g>
  <path d="${path}" fill="none" class="ol" stroke-width="${r(k * 0.22)}"/>
  ${labels}${arrow}`;
  return drawing(W, H, { surface: 'bb', defs, body, title, dim });
}

function chip(x, cy, c, code, metalId, k, { ghost = false } = {}) {
  const y = cy - c.w / 2;
  let s = `<g${ghost ? ' class="ghost"' : ''}>
    <rect x="${r(x)}" y="${r(y)}" width="${c.l}" height="${c.w}" fill="#1c1c1c" rx="0.03" class="ol-light" stroke-width="${r(k * 0.15)}"/>
    <rect x="${r(x)}" y="${r(y)}" width="${c.t}" height="${c.w}" fill="url(#${metalId})"/>
    <rect x="${r(x + c.l - c.t)}" y="${r(y)}" width="${c.t}" height="${c.w}" fill="url(#${metalId})"/>`;
  if (code) s += text(x + c.l / 2, cy + 0.01, code, { size: fit(code, (c.l - 2 * c.t) * 0.86, c.w * 0.46), fill: '#efefe9', weight: 500 });
  return s + '</g>';
}

/** A row of chip resistors at the same scale, each with the marking it would carry. */
function drawChipRow(items, title) {
  const gap = 1.0, m = 0.7;
  const chips = items.map(it => ({ ...it, ...CHIP[it.pkg] }));
  const maxW = Math.max(...chips.map(c => c.w));
  const W = chips.reduce((a, c) => a + c.l, 0) + gap * (chips.length - 1) + 2 * m;
  const k = W / 100;
  const H = m + maxW + 1.35;
  const cy = m + maxW / 2;
  const metal = uid('m');
  let x = m, body = '';
  for (const c of chips) {
    body += chip(x, cy, c, c.code, metal, k, { ghost: c.code === null });
    body += label(x + c.l / 2, cy + maxW / 2 + 0.5, c.pkg, 3.6 * k, { cls: 'silk' });
    x += c.l + gap;
  }
  return drawing(W, H, { surface: 'pcb', defs: metalGradient(metal, 'v'), body, title });
}

/** Small drawing for the landing page. */
export function sampleResistorSVG(v) {
  return drawAxial(colorBands(v, 4, 5), '#dcc69a', `${formatOhms(v)} resistor`).svg;
}

// ---------------------------------------------------------------- page sections

function bandTable(enc) {
  const rows = enc.bands.map(b => `<tr><td>${swatch(b.color && b.color.hex, 'no band')}</td><td>${b.color ? cap(b.color.name) : 'No band'}</td><td>${b.role}</td><td class="val">${esc(b.value)}</td></tr>`);
  return `<table class="bands"><tbody>${rows.join('')}</tbody></table>`;
}

function calcLine(enc, tol) {
  if (enc.zero) return `<p class="calc">One black band <span class="eq">=</span> <strong>0 Ω</strong></p>`;
  return `<p class="calc">${enc.m} × ${multOhms(enc.e)} <span class="eq">=</span> <strong>${formatOhms(enc.shown)}</strong>, ±${tol} %</p>`;
}

function thtLevel(v) {
  if (v === 0) return ['common', ''];
  if (v < 0.1) return ['rare', 'Below 0.1 Ω you are into current-sense shunts. Through-hole ones are usually wirewound with the value printed on them, not color-coded.'];
  if (v < 1) return ['uncommon', 'Sub-ohm resistors exist (gold or silver multiplier band) but are rarely in lab kits.'];
  if (v <= 10e6) return ['common', ''];
  if (v <= 100e6) return ['uncommon', 'Above 10 MΩ distributors stock them, but most kits stop at 10 MΩ.'];
  return ['rare', 'Above 100 MΩ you need specialty high-megohm resistors.'];
}
function smtLevel(v) {
  if (v === 0) return ['common', ''];
  if (v < 1) return ['uncommon', 'Sub-ohm chips are current-sense resistors, usually in larger packages, marked with R notation like R10.'];
  if (v <= 10e6) return ['common', ''];
  if (v <= 100e6) return ['uncommon', 'Most chip resistor series stop at 10 MΩ; high-ohm series go further.'];
  return ['rare', 'Above 100 MΩ you need specialty high-ohm chip resistors.'];
}

function thtPart(v, nBands, tol, userTol) {
  const enc = colorBands(v, nBands, tol);
  const title = v === 0 ? 'Axial jumper, 1 band' : `Axial resistor, ${nBands} bands`;
  if (enc.error) {
    return part({ title, level: ['none', `${formatOhms(v)} is outside the range a ${nBands}-band code can express.`] });
  }
  const metal = tol <= 2;
  const bodyHex = metal ? '#79abd9' : '#dcc69a';
  let level = worst(thtLevel(v));
  const notes = [];
  if (!enc.exact) {
    const digits = nBands - 2;
    level = ['none', `${nBands} bands hold only ${digits} significant digits, so this drawing shows the nearest: ${formatOhms(enc.shown)}.${nBands === 4 ? ' Parts with this exact value use 5 bands.' : ''}`];
  }
  if (enc.zero) {
    notes.push('A single black band is a 0 Ω jumper: a wire in resistor form, used to hop over traces.');
  } else if (nBands === 4) {
    notes.push('Hold it so the bands bunch toward the left and the gold or silver band is on the right. Read left to right.');
    notes.push(metal ? 'Blue body: usually metal film.' : 'Beige body: usually carbon film, ±5 %.');
  } else {
    notes.push('Three digits, then the multiplier, then tolerance. There is a wider gap before the tolerance band.');
    if (enc.bands[0].color.name === 'brown' && tol === 1) {
      notes.push('Both end bands are brown here, so direction is ambiguous. Use the wider gap, or a multimeter.');
    }
    notes.push('Blue body: usually metal film, ±1 %. Blue, violet and grey bands are hard to tell apart on it, so check with a multimeter when unsure.');
    notes.push('A sixth band, when present, is the temperature coefficient.');
  }
  if (userTol && !TOLERANCE_BANDS.some(t => t.tol === tol)) notes.push(`There is no standard band color for ±${tol} %.`);
  const fig = drawAxial(enc, bodyHex, `${formatOhms(v)} resistor, ${nBands}-band color code`, level[0] === 'none');
  const name = ascii(formatOhms(v));
  return part({
    title,
    size: metal ? '¼ W metal film, about Ø2.5 × 6.3 mm' : '¼ W carbon film, about Ø2.5 × 6.3 mm',
    level, fig,
    read: bandTable(enc) + calcLine(enc, tol),
    notes,
    search: v === 0 ? '0 ohm jumper axial' : `${name} 1/4W ${metal ? `${tol}% metal film` : 'carbon film'} resistor`,
  });
}

function smtPart(v) {
  let rows, items;
  if (v === 0) {
    items = [{ pkg: '1206', code: '0' }, { pkg: '0805', code: '000' }, { pkg: '0603', code: '0' }, { pkg: '0402', code: '' }];
    rows = [['0 or 000', 'Any size large enough to print on', 'A 0 Ω jumper.']];
  } else {
    const c4 = smd4(v), c3 = smd3(v), c96 = eia96(v);
    items = [
      { pkg: '1206', code: c4.code }, { pkg: '0805', code: c3.code },
      { pkg: '0603', code: c96.code ?? c3.code }, { pkg: '0402', code: '' },
    ];
    rows = [
      [c4.code, '4-digit: ±1 % parts, 0805 and larger', c4.read],
      [c3.code, '3-digit: ±5 % parts, 0603 and larger', c3.read],
      [c96.code, 'EIA-96: ±1 % parts in 0603', c96.read],
    ];
  }
  rows.push(['', 'Unmarked: 0402 and smaller', 'Too small to print on. Keep these in their labeled tape, or measure.']);
  const table = `<table class="codes"><thead><tr><th>Marking</th><th>Where you’ll see it</th><th>How to read it</th></tr></thead><tbody>${rows.map(([c, w, h]) =>
    `<tr><td>${c === null ? '<span class="code code-na">—</span>' : c === '' ? '<span class="code code-blank">blank</span>' : `<span class="code">${esc(c)}</span>`}</td><td>${w}</td><td>${h}</td></tr>`).join('')}</tbody></table>`;
  const fig = drawChipRow(items, `${formatOhms(v)} chip resistors with their markings`);
  return part({
    title: v === 0 ? 'Chip jumper' : 'Chip resistor',
    size: 'Shown left to right: 1206, 0805, 0603 and 0402, to the same scale',
    level: smtLevel(v), fig, read: table,
    notes: ['Codes are printed so they read correctly with the chip in one orientation. Turn the board if “101” looks like “IOI”.'],
    search: `${ascii(formatOhms(v))} 0805 resistor`,
  });
}

function colorReference(usedNames) {
  const tolFor = c => { const t = TOLERANCE_BANDS.find(x => x.color && x.color.name === c.name); return t ? `±${t.tol} %` : ''; };
  const rows = DIGIT_COLORS.map((c, i) => [c, String(i), `×${MULT_LABEL[i]}`, tolFor(c)]);
  rows.push([GOLD, '', '×0.1', '±5 %'], [SILVER, '', '×0.01', '±10 %'], [PINK, '', '×0.001', ''], [null, '', '', '±20 %']);
  const body = rows.map(([c, d, m, t]) =>
    `<tr${c && usedNames.has(c.name) ? ' class="used"' : ''}><td>${swatch(c && c.hex)}</td><td>${c ? cap(c.name) : 'No band'}</td><td class="val">${d}</td><td class="val">${m}</td><td class="val">${t}</td></tr>`).join('');
  return `<section class="ref">
  <h2>Color code reference</h2>
  <p>Highlighted rows are the colors on this page. One way to remember the digit order, black to white: “Better Be Right Or Your Great Big Venture Goes Wrong.”</p>
  <table class="ref-table"><thead><tr><th></th><th>Color</th><th>Digit</th><th>Multiplier</th><th>Tolerance</th></tr></thead><tbody>${body}</tbody></table>
</section>`;
}

function seriesFacts(v) {
  if (v === 0) return '<p>A 0 Ω jumper. Same footprint as a resistor, used to bridge two points.</p>';
  const inn = ['E12', 'E24', 'E96'].filter(n => inSeries(v, SERIES[n]));
  if (inn.length) {
    const where = inn.length === 1 ? inn[0] : `${inn.slice(0, -1).join(', ')} and ${inn[inn.length - 1]}`;
    const kitRange = v >= 1 && v <= 10e6;
    const hint = !kitRange ? '' : inn.includes('E24') ? 'You’ll find it in ±5 % kits.' : 'Expect it as a ±1 % part, not in a basic ±5 % kit.';
    return `<p>Standard value in ${where}. ${hint}</p>`;
  }
  const n24 = nearestInSeries(v, SERIES.E24), n96 = nearestInSeries(v, SERIES.E96);
  return `<p class="warn">Not a standard value, so you can’t buy it off the shelf. Nearest: ${link(`/resistor/${rkmOhms(n24)}`, formatOhms(n24))} (E24, ±5 %) or ${link(`/resistor/${rkmOhms(n96)}`, formatOhms(n96))} (E96, ±1 %).</p>`;
}

// ---------------------------------------------------------------- page

export function resistorPage(parsed, extra) {
  const v = parsed.value;
  const userTol = parseTolerance(extra, TOL_LETTER_PCT);
  const facts = [];

  for (const n of parsed.notes) {
    if (n.kind === 'milli') {
      const milli = v / 1e9;
      facts.push(`<p class="note">${n.text} For milliohms, use ${link(`/resistor/${fmtNum(milli)}`, formatOhms(milli))} instead.</p>`);
    } else facts.push(`<p class="note">${n.text}</p>`);
  }
  if (userTol !== null) facts.push(`<p>Shown as ±${userTol} % parts.</p>`);
  if (extra && userTol === null) facts.push(`<p class="note">Ignored “${esc(extra)}”: for resistors the optional last part is a tolerance, like 1% or 5%.</p>`);

  const tol4 = userTol ?? 5, tol5 = userTol ?? 1;
  const writes = [...new Set([rkmOhms(v), `${fmtGrouped(v, 12)} Ω`])].filter(w => w !== formatOhms(v));
  facts.unshift(`<p class="writes">Also written ${writes.map(w => `<span class="code">${esc(w)}</span>`).join(' and ')}.</p>`, seriesFacts(v));

  const tht = v === 0 ? thtPart(0, 4, 5) : thtPart(v, 4, tol4, userTol !== null) + thtPart(v, 5, tol5, userTol !== null);
  const used = new Set();
  [colorBands(v, 4, tol4), colorBands(v, 5, tol5)].forEach(enc => (enc.bands || []).forEach(b => b.color && used.add(b.color.name)));

  return {
    title: `${formatOhms(v)} resistor`,
    headline: `${headline(formatOhms(v))}<span class="hl-kind">resistor</span>`,
    facts: facts.join(''),
    tht: paneHTML('tht', tht),
    smt: paneHTML('smt', smtPart(v)),
    reference: colorReference(used),
  };
}
