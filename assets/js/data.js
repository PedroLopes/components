// data.js — every lookup table the site needs. Small enough to embed;
// everything else (color codes, SMD codes, ceramic codes) is computed.

// ---------- Resistor color code (IEC 60062) ----------
export const DIGIT_COLORS = [
  { name: 'black',  hex: '#161616' },
  { name: 'brown',  hex: '#7a4321' },
  { name: 'red',    hex: '#d42a20' },
  { name: 'orange', hex: '#f2761b' },
  { name: 'yellow', hex: '#f6d21c' },
  { name: 'green',  hex: '#259246' },
  { name: 'blue',   hex: '#2254c4' },
  { name: 'violet', hex: '#7b3bb3' },
  { name: 'grey',   hex: '#8c8c8c' },
  { name: 'white',  hex: '#f7f7f3' },
];
export const GOLD   = { name: 'gold',   hex: '#c9a23c' };
export const SILVER = { name: 'silver', hex: '#c4c7cb' };
export const PINK   = { name: 'pink',   hex: '#f2a2c3' };

export function multiplierColor(exp) {
  if (exp >= 0 && exp <= 9) return DIGIT_COLORS[exp];
  if (exp === -1) return GOLD;
  if (exp === -2) return SILVER;
  if (exp === -3) return PINK;
  return null;
}

// Tolerance band colors, in percent. 20 % has no band at all.
export const TOLERANCE_BANDS = [
  { tol: 0.05, color: DIGIT_COLORS[8] },
  { tol: 0.1,  color: DIGIT_COLORS[7] },
  { tol: 0.25, color: DIGIT_COLORS[6] },
  { tol: 0.5,  color: DIGIT_COLORS[5] },
  { tol: 1,    color: DIGIT_COLORS[1] },
  { tol: 2,    color: DIGIT_COLORS[2] },
  { tol: 5,    color: GOLD },
  { tol: 10,   color: SILVER },
  { tol: 20,   color: null },
];

// Tolerance letter codes (resistor part numbers, capacitor markings)
export const TOL_LETTER_PCT = { B: 0.1, C: 0.25, D: 0.5, F: 1, G: 2, J: 5, K: 10, M: 20 };
export const CAP_TOL_LETTERS = [
  ['B', '±0.1 pF'], ['C', '±0.25 pF'], ['D', '±0.5 pF'],
  ['F', '±1 %'], ['G', '±2 %'], ['J', '±5 %'], ['K', '±10 %'], ['M', '±20 %'], ['Z', '+80 / −20 %'],
];

// ---------- Standard value series (IEC 60063) ----------
export const E6  = [10, 15, 22, 33, 47, 68];
export const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
export const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];
export const E96 = [
  100, 102, 105, 107, 110, 113, 115, 118, 121, 124, 127, 130, 133, 137, 140, 143,
  147, 150, 154, 158, 162, 165, 169, 174, 178, 182, 187, 191, 196, 200, 205, 210,
  215, 221, 226, 232, 237, 243, 249, 255, 261, 267, 274, 280, 287, 294, 301, 309,
  316, 324, 332, 340, 348, 357, 365, 374, 383, 392, 402, 412, 422, 432, 442, 453,
  464, 475, 487, 499, 511, 523, 536, 549, 562, 576, 590, 604, 619, 634, 649, 665,
  681, 698, 715, 732, 750, 768, 787, 806, 825, 845, 866, 887, 909, 931, 953, 976,
];

// EIA-96 SMD code: 2-digit index into E96 + multiplier letter.
export const EIA96_LETTER = { '-3': 'Z', '-2': 'Y', '-1': 'X', 0: 'A', 1: 'B', 2: 'C', 3: 'D', 4: 'E', 5: 'F' };
export const EIA96_ALT    = { '-2': 'R', '-1': 'S', 1: 'H' };

// ---------- Capacitor voltage codes ----------
// eia: 2-character JIS/EIA code (aluminum electrolytics, MLCC part numbers)
// ta:  single letter used on many tantalum chips (AVX/Kemet style; varies by maker)
export const VOLTAGE_CODES = [
  { v: 2.5, eia: '0E', ta: 'e' },
  { v: 4,   eia: '0G', ta: 'G' },
  { v: 6.3, eia: '0J', ta: 'J' },
  { v: 10,  eia: '1A', ta: 'A' },
  { v: 16,  eia: '1C', ta: 'C' },
  { v: 20,  eia: '1D', ta: 'D' },
  { v: 25,  eia: '1E', ta: 'E' },
  { v: 35,  eia: '1V', ta: 'V' },
  { v: 50,  eia: '1H', ta: 'T' },
  { v: 63,  eia: '1J' },
  { v: 80,  eia: '1K' },
  { v: 100, eia: '2A' },
  { v: 160, eia: '2C' },
  { v: 200, eia: '2D' },
  { v: 250, eia: '2E' },
  { v: 350, eia: '2V' },
  { v: 400, eia: '2G' },
  { v: 450, eia: '2W' },
  { v: 630, eia: '2J' },
];
export const voltageCode = v => VOLTAGE_CODES.find(c => Math.abs(c.v - v) < 1e-9) || null;

// ---------- Packages ----------
// Chip (resistor / MLCC) sizes, imperial code → mm. t = termination length.
export const CHIP = {
  '0201': { l: 0.6, w: 0.3,  t: 0.15, metric: '0603' },
  '0402': { l: 1.0, w: 0.5,  t: 0.25, metric: '1005' },
  '0603': { l: 1.6, w: 0.8,  t: 0.3,  metric: '1608' },
  '0805': { l: 2.0, w: 1.25, t: 0.4,  metric: '2012' },
  '1206': { l: 3.2, w: 1.6,  t: 0.5,  metric: '3216' },
  '1210': { l: 3.2, w: 2.5,  t: 0.5,  metric: '3225' },
  '1812': { l: 4.5, w: 3.2,  t: 0.6,  metric: '4532' },
};
export const CHIP_ORDER = ['0201', '0402', '0603', '0805', '1206', '1210', '1812'];

// Molded tantalum cases, by rough µF·V capability.
export const TANTALUM_CASES = [
  { id: 'A', eia: '3216-18', l: 3.2, w: 1.6, maxCV: 100 },
  { id: 'B', eia: '3528-21', l: 3.5, w: 2.8, maxCV: 330 },
  { id: 'C', eia: '6032-28', l: 6.0, w: 3.2, maxCV: 1000 },
  { id: 'D', eia: '7343-31', l: 7.3, w: 4.3, maxCV: 2500 },
  { id: 'E', eia: '7343-43', l: 7.3, w: 4.3, maxCV: 5000 },
];

// Radial aluminum electrolytic can sizes vs µF·V (typical general-purpose series).
export const RADIAL_CANS = [
  { maxCV: 100,     d: 4,    h: 7,    p: 1.5 },
  { maxCV: 1200,    d: 5,    h: 11,   p: 2.0 },
  { maxCV: 3000,    d: 6.3,  h: 11,   p: 2.5 },
  { maxCV: 6000,    d: 8,    h: 11.5, p: 3.5 },
  { maxCV: 12000,   d: 10,   h: 12.5, p: 5.0 },
  { maxCV: 25000,   d: 10,   h: 20,   p: 5.0 },
  { maxCV: 55000,   d: 12.5, h: 25,   p: 5.0 },
  { maxCV: 120000,  d: 16,   h: 25,   p: 7.5 },
  { maxCV: 250000,  d: 18,   h: 35.5, p: 7.5 },
  { maxCV: 500000,  d: 22,   h: 40,   p: 10, snap: true },
  { maxCV: 1000000, d: 30,   h: 45,   p: 10, snap: true },
  { maxCV: Infinity, d: 35,  h: 60,   p: 10, snap: true },
];

// SMD (V-chip) aluminum electrolytic can sizes vs µF·V.
export const SMD_CANS = [
  { maxCV: 120,   d: 4,    h: 5.4 },
  { maxCV: 400,   d: 5,    h: 5.4 },
  { maxCV: 1000,  d: 6.3,  h: 5.4 },
  { maxCV: 3000,  d: 6.3,  h: 7.7 },
  { maxCV: 6000,  d: 8,    h: 10.2 },
  { maxCV: 12000, d: 10,   h: 10.2 },
  { maxCV: 25000, d: 12.5, h: 13.5 },
  { maxCV: 50000, d: 16,   h: 16.5 },
  { maxCV: 80000, d: 18,   h: 21.5 },
];
