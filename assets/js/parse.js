// parse.js — turn URL fragments like "4k7", "100M", "0R47", "100u", "4n7"
// into numbers, and numbers back into the ways people write them.

import { E12, E24, E96, E6 } from './data.js';

const pow10 = e => (e >= 0 ? 10 ** e : 1 / 10 ** -e);
const mulPow10 = (m, e) => (e >= 0 ? m * 10 ** e : m / 10 ** -e);

/** Split a positive value into an n-digit integer mantissa and a power of ten.
 *  sig(4700, 2) → { m: 47, e: 2, approx: 4700, exact: true } */
export function sig(value, n) {
  if (!(value > 0) || !isFinite(value)) return null;
  let e = Math.floor(Math.log10(value)) - (n - 1);
  let m = Math.round(value / pow10(e));
  if (m >= 10 ** n) { e += 1; m = Math.round(value / pow10(e)); }
  if (m < 10 ** (n - 1)) { e -= 1; m = Math.round(value / pow10(e)); }
  const approx = mulPow10(m, e);
  return { m, e, approx, exact: Math.abs(approx - value) / value < 1e-9 };
}

/** Shortest plain number with at most `digits` significant digits: 4.70 → "4.7" */
export function fmtNum(x, digits = 4) {
  const s = String(Number(Number(x).toPrecision(digits)));
  return s.includes('e') ? Number(x).toLocaleString('en-US', { maximumSignificantDigits: digits }) : s;
}
export const fmtGrouped = (x, digits = 6) =>
  Number(x).toLocaleString('en-US', { maximumSignificantDigits: digits });

function cleanup(v) { return Number(v.toPrecision(12)); }

// Shared "digits, optional decimal, optional letter-as-decimal" parser.
// Returns { value, letter } where letter is the (lowercased) prefix letter.
function parseNumberWithLetter(s, letters) {
  const re = new RegExp(`^(\\d*)(?:\\.(\\d*))?(${letters})?(\\d*)$`, 'i');
  const m = s.match(re);
  if (!m) return null;
  const [, ip = '', fp, letter, after = ''] = m;
  if (fp !== undefined && after) return null; // "4.7k7" is nonsense
  const frac = fp !== undefined ? fp : after;
  if (!ip && !frac) return null;
  return { ip: ip || '0', frac, letter: letter || '' };
}

// ---------- Resistance ----------
const R_MULT = { '': 1, r: 1, k: 1e3, m: 1e6, meg: 1e6, g: 1e9 };

export function parseResistance(raw) {
  const input = String(raw ?? '');
  let s = input.trim().replace(/\s+/g, '').replace(/,/g, '.');
  s = s.replace(/(ohms?|Ω|Ω)$/i, '');
  const p = parseNumberWithLetter(s, 'meg|r|k|m|g');
  if (!p) return { ok: false, input, error: `“${input}” isn’t a resistance I can read.` };
  const L = p.letter.toLowerCase();
  const value = cleanup(Number(p.ip + p.frac) * R_MULT[L] / 10 ** p.frac.length);
  const notes = [];
  if (p.letter === 'm') {
    notes.push({ kind: 'milli', text: 'Read lowercase “m” as mega (MΩ), the way most people mean it for resistors.' });
  }
  return { ok: true, input, value, notes };
}

// ---------- Capacitance (internally in pF) ----------
const C_MULT = { p: 1, n: 1e3, u: 1e6, m: 1e9, f: 1e12 };

export function parseCapacitance(raw) {
  const input = String(raw ?? '');
  let s = input.trim().replace(/\s+/g, '').replace(/,/g, '.').replace(/[µμ]/g, 'u');
  let farad = false;
  if (/farads?$/i.test(s)) { s = s.replace(/farads?$/i, ''); farad = true; }
  else if (/mfd$/i.test(s)) { s = s.replace(/mfd$/i, 'u'); } // vintage "MFD" = µF
  else if (/[pnum]f$/i.test(s)) { s = s.slice(0, -1); }
  else if (/\df$/i.test(s)) { s = s.slice(0, -1); farad = true; }

  const p = parseNumberWithLetter(s, 'p|n|u|m');
  if (!p) return { ok: false, input, error: `“${input}” isn’t a capacitance I can read.` };
  const L = p.letter.toLowerCase();
  if (!L && !farad) {
    return { ok: false, input, unitless: true, number: Number(p.ip + '.' + (p.frac || '0')), digits: s,
      error: `“${input}” has no unit. Capacitors need one: p, n, u (µ) or m.` };
  }
  const mult = farad && !L ? C_MULT.f : C_MULT[L];
  const pF = cleanup(Number(p.ip + p.frac) * mult / 10 ** p.frac.length);
  const notes = [];
  if (L === 'm') notes.push({ kind: 'info', text: '“m” read as milli: 1 mF = 1000 µF. (Old capacitors printed “MF” or “MFD” for microfarads.)' });
  return { ok: true, input, pF, notes };
}

/** Decode a 3-digit ceramic/tantalum code (pF): "104" → 100000 */
export function decodeCapCode(code) {
  const m = String(code).match(/^(\d)(\d)(\d)$/);
  if (!m) {
    const r = String(code).match(/^(\d*)r(\d+)$/i);
    return r ? Number((r[1] || '0') + '.' + r[2]) : null;
  }
  const exp = Number(m[3]);
  const base = Number(m[1] + m[2]);
  if (exp === 8) return base * 0.01;
  if (exp === 9) return base * 0.1;
  return base * 10 ** exp;
}

// ---------- Extra URL segment ----------
export function parseVoltage(raw) {
  if (!raw) return null;
  const s = String(raw).trim().toLowerCase().replace(/,/g, '.');
  let m = s.match(/^(\d+)v(\d+)$/); // 6V3
  if (m) return Number(`${m[1]}.${m[2]}`);
  m = s.match(/^(\d+(?:\.\d+)?)\s*(v|vdc|volts?)?$/);
  if (m) return Number(m[1]);
  m = s.match(/^(\d+(?:\.\d+)?)\s*kv$/);
  if (m) return Number(m[1]) * 1000;
  return null;
}

export function parseTolerance(raw, letters) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (/^[a-z]$/i.test(s) && letters[s.toUpperCase()] !== undefined) return letters[s.toUpperCase()];
  const m = s.match(/^±?(\d+(?:\.\d+)?)\s*(%|pct|percent)?$/i);
  return m ? Number(m[1]) : null;
}

// ---------- Formatting ----------
export function formatOhms(v) {
  if (v === 0) return '0 Ω';
  if (v < 0.1) return `${fmtNum(v * 1e3)} mΩ`;
  if (v < 1e3) return `${fmtNum(v)} Ω`;
  if (v < 1e6) return `${fmtNum(v / 1e3)} kΩ`;
  if (v < 1e9) return `${fmtNum(v / 1e6)} MΩ`;
  return `${fmtNum(v / 1e9)} GΩ`;
}

export function formatFarads(pF) {
  if (pF < 1e3) return `${fmtNum(pF)} pF`;
  if (pF < 1e6) return `${fmtNum(pF / 1e3)} nF`;
  if (pF < 1e12) return `${fmtNum(pF / 1e6)} µF`;
  return `${fmtNum(pF / 1e12)} F`;
}

/** Same capacitance in the units people actually use side by side. */
export function capEquivalents(pF) {
  const out = [];
  if (pF >= 1e3) out.push(`${fmtGrouped(pF / 1e6)} µF`);
  if (pF >= 1 && pF <= 1e8) out.push(`${fmtGrouped(pF / 1e3)} nF`);
  if (pF < 1e7) out.push(`${fmtGrouped(pF)} pF`);
  return out;
}

/** RKM code (IEC 60062): the letter replaces the decimal point. 4700 → "4k7" */
export function rkmOhms(v) {
  if (v === 0) return '0R';
  const [L, d] = v < 1e3 ? ['R', 1] : v < 1e6 ? ['k', 1e3] : v < 1e9 ? ['M', 1e6] : ['G', 1e9];
  const x = fmtNum(v / d, 4);
  if (!x.includes('.')) return x + L;
  const [a, b] = x.split('.');
  return (a === '0' ? '' : a) + L + b;
}
export function rkmFarads(pF) {
  const [L, d] = pF < 1e3 ? ['p', 1] : pF < 1e6 ? ['n', 1e3] : pF < 1e12 ? ['u', 1e6] : ['F', 1e12];
  const x = fmtNum(pF / d, 4);
  if (!x.includes('.')) return x + L;
  const [a, b] = x.split('.');
  return (a === '0' ? '' : a) + L + b;
}

// ---------- Standard series ----------
export function inSeries(value, series) {
  const n = series[0] >= 100 ? 3 : 2;
  const s = sig(value, n);
  return !!s && s.exact && series.includes(s.m);
}

/** Nearest value of a series (geometric distance). */
export function nearestInSeries(value, series) {
  if (!(value > 0)) return null;
  const n = series[0] >= 100 ? 3 : 2;
  const decade = Math.floor(Math.log10(value)) - (n - 1);
  let best = null;
  for (const d of [decade - 1, decade, decade + 1]) {
    for (const m of series) {
      const v = mulPow10(m, d);
      const dist = Math.abs(Math.log(v / value));
      if (!best || dist < best.dist) best = { v: cleanup(v), dist };
    }
  }
  return best.v;
}

export const SERIES = { E6, E12, E24, E96 };
