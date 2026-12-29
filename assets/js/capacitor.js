// capacitor.js — ceramic codes, electrolytic markings, drawings and the capacitor page.
import { CHIP, CHIP_ORDER, TANTALUM_CASES, RADIAL_CANS, SMD_CANS, CAP_TOL_LETTERS, VOLTAGE_CODES, voltageCode } from './data.js';
import { sig, fmtNum, formatFarads, capEquivalents, rkmFarads, inSeries, nearestInSeries, parseVoltage, decodeCapCode, SERIES } from './parse.js';
import { uid, r, fit, text, label, metalGradient, cylinderShade, radialMetal, drawing } from './svg.js';
import { part, paneHTML, link, worst, headline, esc } from './ui.js';

const fmtV = v => (v >= 1000 ? `${fmtNum(v / 1000)} kV` : `${fmtNum(v)} V`);
const markV = v => (v >= 1000 ? `${fmtNum(v / 1000)}KV` : `${fmtNum(v)}V`);
const ascii = s => s.replace('µ', 'u').replace(/\s+/g, '');
const tolText = L => (CAP_TOL_LETTERS.find(([l]) => l === L) || [L, ''])[1];

// ---------------------------------------------------------------- codes

/** 3-digit picofarad code used on ceramics and tantalums. 100 nF → "104" */
export function ceramicCode(pF) {
  const s = sig(pF, 2);
  if (pF < 10) {
    const x = fmtNum(s.approx, 2);
    const code = x.includes('.') ? x.replace('.', 'R') : `${x}R0`;
    return { code, exact: s.exact, read: `R is the decimal point, in picofarads: ${formatFarads(s.approx)}.` };
  }
  if (s.e > 9) return { code: null, exact: false, read: 'Too large for a 3-digit code.' };
  const z = s.e === 0 ? 'no zeros' : s.e === 1 ? '1 zero' : `${s.e} zeros`;
  return { code: `${s.m}${s.e}`, m: s.m, e: s.e, exact: s.exact, read: `${s.m}, then ${z}, in picofarads: ${fmtNum(s.approx, 6).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} pF${s.approx >= 1000 ? ` = ${formatFarads(s.approx)}` : ''}.` };
}

const ceramicTolLetter = pF => (pF < 10 ? 'C' : pF <= 1000 ? 'J' : 'K');

// ---------------------------------------------------------------- typical ratings

function typicalV(kind, pF) {
  const uF = pF / 1e6;
  switch (kind) {
    case 'disc': return 50;
    case 'dipped': return uF <= 1 ? 50 : uF <= 10 ? 25 : 16;
    case 'alu': return uF <= 4.7 ? 50 : uF <= 2200 ? 25 : uF <= 10000 ? 16 : 10;
    case 'smdalu': return uF <= 4.7 ? 50 : uF <= 470 ? 25 : 16;
    case 'tant': return uF <= 47 ? 16 : uF <= 100 ? 10 : uF <= 330 ? 6.3 : 4;
    case 'mlcc': return pF <= 1e5 ? 50 : uF <= 1 ? 25 : uF <= 10 ? 16 : uF <= 22 ? 10 : uF <= 100 ? 6.3 : 4;
    default: return 25;
  }
}

// Availability rules: [level, reason]. Ranges are typical catalog ranges, not hard limits.
const AV = {
  disc(pF) {
    if (pF >= 1 && pF <= 1e5) return ['common', ''];
    if ((pF >= 0.5 && pF < 1) || (pF > 1e5 && pF <= 4.7e5)) return ['uncommon', 'At the edge of what disc ceramics come in.'];
    return ['none', pF > 1e5 ? 'Disc ceramics top out around 0.47 µF. Use a multilayer ceramic or an electrolytic.' : 'Too small for a disc ceramic.'];
  },
  dipped(pF, V) {
    const uF = pF / 1e6, cv = uF * V;
    let a;
    if (pF >= 1 && uF <= 10) a = ['common', ''];
    else if (uF > 10 && uF <= 47) a = ['uncommon', 'Leaded multilayer ceramics this large exist but are uncommon.'];
    else a = ['none', uF > 47 ? 'Leaded ceramics stop around 47 µF. Use an electrolytic, or an SMD ceramic.' : 'Too small for this style.'];
    return worst(a, cv > 500 ? ['uncommon', `${formatFarads(pF)} at ${fmtV(V)} is a lot to ask of a leaded ceramic.`] : null);
  },
  alu(pF, V) {
    const uF = pF / 1e6;
    let a;
    if (uF < 0.1) a = ['none', 'Aluminum electrolytics start around 0.1 µF. Below that, use ceramic or film.'];
    else if (uF < 0.47) a = ['uncommon', 'Very small for an electrolytic; a ceramic is the usual choice.'];
    else if (uF <= 22000) a = ['common', ''];
    else if (uF <= 1e6) a = ['uncommon', 'Large-can territory: snap-in or screw-terminal parts.'];
    else a = ['none', 'Above about 1 F you want a supercapacitor (EDLC), typically 2.7 V cells. Those are polarized too.'];
    const b = V > 630 ? ['none', 'Aluminum electrolytics top out around 450 to 600 V.'] : V > 450 ? ['uncommon', 'Very high voltage for an electrolytic.'] : null;
    return worst(a, b);
  },
  mlcc(pF, V) {
    const uF = pF / 1e6, cv = uF * V;
    let a;
    if (pF < 0.1) a = ['none', 'Too small even for an MLCC.'];
    else if (pF < 1) a = ['uncommon', 'Sub-picofarad parts exist for RF work.'];
    else if (uF <= 47) a = ['common', ''];
    else if (uF <= 220) a = ['uncommon', 'Only in large cases at low voltage.'];
    else a = ['none', 'Ceramic chips stop around 220 µF. Use an electrolytic or polymer part.'];
    const b = cv > 2500 ? ['none', `No ceramic chip packs ${formatFarads(pF)} at ${fmtV(V)}.`]
      : cv > 600 ? ['uncommon', `${formatFarads(pF)} at ${fmtV(V)} needs a large, expensive chip.`]
      : V > 1000 ? ['uncommon', 'High-voltage MLCC.'] : null;
    return worst(a, b);
  },
  tant(pF, V) {
    const uF = pF / 1e6, cv = uF * V;
    let a;
    if (uF < 0.1) a = ['none', 'Tantalum chips start around 0.1 µF.'];
    else if (uF <= 470) a = ['common', ''];
    else if (uF <= 1500) a = ['uncommon', 'Only at low voltage in the largest cases.'];
    else a = ['none', 'Beyond what tantalum chips offer.'];
    const b = V > 75 ? ['none', 'Tantalum capacitors stop around 50 to 75 V.']
      : cv > 5000 ? ['none', `No standard tantalum case holds ${formatFarads(pF)} at ${fmtV(V)}.`]
      : V > 50 ? ['uncommon', 'High voltage for a tantalum.']
      : cv > 2500 ? ['uncommon', 'Needs the largest (E) case.'] : null;
    return worst(a, b);
  },
  smdalu(pF, V) {
    const uF = pF / 1e6, cv = uF * V;
    let a;
    if (uF < 0.1) a = ['none', 'SMD aluminum electrolytics start around 0.1 µF.'];
    else if (uF <= 1000) a = ['common', ''];
    else if (uF <= 6800) a = ['uncommon', 'Large SMD cans (16–18 mm) only.'];
    else a = ['none', 'Too large for an SMD can. Use a through-hole part.'];
    const b = V > 450 ? ['none', 'Too high a voltage for an SMD electrolytic.']
      : cv > 80000 ? ['none', `No SMD can holds ${formatFarads(pF)} at ${fmtV(V)}.`]
      : V > 100 ? ['uncommon', 'High voltage for an SMD electrolytic.'] : null;
    return worst(a, b);
  },
};

function mlccPackage(pF, V) {
  const uF = pF / 1e6, cv = uF * V;
  let p = pF <= 1e4 ? '0402' : uF <= 1 ? '0603' : uF <= 10 ? '0805' : uF <= 22 ? '1206' : '1210';
  const atLeast = q => { if (CHIP_ORDER.indexOf(p) < CHIP_ORDER.indexOf(q)) p = q; };
  if (cv > 100) atLeast('0805');
  if (cv > 250) atLeast('1206');
  if (cv > 600) atLeast('1210');
  if (V > 250) atLeast('1206');
  return p;
}
const dielectric = pF => (pF <= 1000 ? 'C0G' : pF <= 1e6 ? 'X7R' : 'X5R');

// ---------------------------------------------------------------- drawings

function drip(lx, edgeY, bottomY, hw = 0.42) {
  return `<path d="M${r(lx - hw)} ${r(edgeY)}C${r(lx - hw)} ${r(edgeY + 0.5)} ${r(lx - 0.2)} ${r(bottomY - 0.35)} ${r(lx)} ${r(bottomY)}C${r(lx + 0.2)} ${r(bottomY - 0.35)} ${r(lx + hw)} ${r(edgeY + 0.5)} ${r(lx + hw)} ${r(edgeY)}Z"/>`;
}

/** Wire leads that leave the body close together and kink out to the hole pitch. */
function bentLeads(cx, exitHalf, pitch, yTop, yBend, yEnd, w = 0.5) {
  return [-1, 1].map(sgn => {
    const xt = cx + sgn * exitHalf, xb = cx + sgn * pitch / 2;
    const d = Math.abs(xb - xt) < 0.01 ? `M${r(xt)} ${r(yTop)}V${r(yEnd)}`
      : `M${r(xt)} ${r(yTop)}V${r(yBend)}L${r(xb)} ${r(yBend + Math.abs(xb - xt) * 0.9)}V${r(yEnd)}`;
    return `<path d="${d}" fill="none" stroke="#a3a8ae" stroke-width="${w}" stroke-linejoin="round"/>
      <path d="${d}" fill="none" stroke="#eceef0" stroke-width="${r(w * 0.28)}" stroke-linejoin="round" transform="translate(${r(-w * 0.18)} 0)"/>`;
  }).join('');
}

function leadPair(xs, y0, y1, metalId, w = 0.5) {
  return xs.map(x => `<rect x="${r(x - w / 2)}" y="${r(y0)}" width="${w}" height="${r(y1 - y0)}" fill="url(#${metalId})"/>`).join('');
}

function drawDisc({ code, sub, d, pitch, title, dim }) {
  const W = Math.max(d, pitch) + 3.4, H = d + 7, cx = W / 2, cy = 1 + d / 2, R = d / 2, k = W / 100;
  const hi = uid('h');
  const ex = Math.min(pitch / 2, R * 0.45);
  const coat = '#d27a2c';
  const drips = [-1, 1].map(sg => { const lx = cx + sg * ex; return drip(lx, cy + Math.sqrt(R * R - (lx - cx) ** 2) - 0.3, cy + R + 0.95); }).join('');
  const fs = fit(code, d * 0.72, d * 0.3);
  const body = `${bentLeads(cx, ex, pitch, cy, cy + R + 0.5, H - 0.4)}
  <g fill="${coat}">${drips}<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R)}"/></g>
  <circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R)}" fill="url(#${hi})" class="ol" stroke-width="${r(k * 0.25)}"/>
  ${text(cx, cy - d * 0.07, code, { size: fs, fill: '#2a1705', weight: 700 })}
  ${sub ? text(cx, cy + d * 0.24, sub, { size: Math.min(fs * 0.62, fit(sub, d * 0.6, d * 0.2)), fill: '#2a1705', weight: 600 }) : ''}`;
  const defs = `<radialGradient id="${hi}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></radialGradient>`;
  return drawing(W, H, { surface: 'bb', defs, body, title, dim });
}

function drawDipped({ code, sub, w, h, pitch, title, dim }) {
  const W = Math.max(w, pitch) + 3.4, H = h + 7, cx = W / 2, y0 = 1, k = W / 100;
  const hi = uid('h');
  const ex = Math.min(pitch / 2, w * 0.3);
  const coat = '#2f62ad';
  const drips = [-1, 1].map(sg => drip(cx + sg * ex, y0 + h - 0.6, y0 + h + 0.9)).join('');
  const fs = fit(code, w * 0.7, h * 0.28);
  const shape = `<rect x="${r(cx - w / 2)}" y="${y0}" width="${w}" height="${h}" rx="${r(w * 0.34)}" ry="${r(h * 0.36)}"/>`;
  const body = `${bentLeads(cx, ex, pitch, y0 + h * 0.5, y0 + h + 0.5, H - 0.4)}
  <g fill="${coat}">${drips}${shape}</g>
  <g fill="url(#${hi})" class="ol" stroke-width="${r(k * 0.25)}">${shape}</g>
  ${text(cx, y0 + h * 0.43, code, { size: fs, fill: '#eef3fb', weight: 600 })}
  ${sub ? text(cx, y0 + h * 0.7, sub, { size: fs * 0.62, fill: '#eef3fb', weight: 600 }) : ''}`;
  const defs = `<radialGradient id="${hi}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>`;
  return drawing(W, H, { surface: 'bb', defs, body, title, dim });
}

/** Radial aluminum electrolytic: side view (with stripe) plus a small top view. */
function drawRadial({ d, h, p, lines, snap, title, dim }) {
  const m = 1, gap = Math.max(1.6, d * 0.18);
  const sx = m, sy = m, lenNeg = snap ? 3.5 : 4, lenPos = snap ? 3.5 : 5.6;
  const W = m + d + gap + d + m, H = sy + h + lenPos + 1.8, k = W / 100;
  const cx = sx + d / 2;
  const id = { metal: uid('m'), shade: uid('s'), clip: uid('c'), top: uid('t') };
  const rr = Math.min(0.9, d * 0.12);
  const can = `M${r(sx)} ${r(sy + rr)}Q${r(sx)} ${r(sy)} ${r(sx + rr)} ${r(sy)}H${r(sx + d - rr)}Q${r(sx + d)} ${r(sy)} ${r(sx + d)} ${r(sy + rr)}V${r(sy + h - 0.3)}Q${r(sx + d)} ${r(sy + h)} ${r(sx + d - 0.3)} ${r(sy + h)}H${r(sx + 0.3)}Q${r(sx)} ${r(sy + h)} ${r(sx)} ${r(sy + h - 0.3)}Z`;
  const sleeve = '#1f3770', stripeC = '#b3c3e3';
  const lw = snap ? 1.1 : d >= 10 ? 0.6 : 0.5;
  const xN = cx - p / 2, xP = cx + p / 2;
  const sX = sx + d * 0.1, sW = Math.max(0.9, d * 0.2);
  const gy = sy + h - Math.min(1.5, h * 0.13);

  let minus = '';
  const step = Math.max(1.5, sW * 1.6), mh = Math.max(0.16, sW * 0.11);
  for (let y = sy + 1.1; y < gy - 0.6; y += step) minus += `<rect x="${r(sX + sW * 0.24)}" y="${r(y)}" width="${r(sW * 0.52)}" height="${r(mh)}" fill="${sleeve}"/>`;

  // Printed text, right of the stripe.
  const xa = sX + sW + 0.35, xb = sx + d - 0.35, ya = sy + 0.9, yb = gy - 0.4;
  const aw = xb - xa, ah = yb - ya;
  let print = '';
  if (d >= 8) {
    const n = lines.length;
    const fs = Math.min(2.4, ...lines.map(l => fit(l, aw, ah / (n * 1.5))));
    const block = n * fs * 1.35, y0 = ya + (ah - block) / 2 + fs * 0.675;
    lines.forEach((l, i) => { print += text((xa + xb) / 2, y0 + i * fs * 1.35, l, { size: fs, fill: '#eef2fb', weight: 600 }); });
  } else {
    const colW = aw / lines.length;
    const fs = Math.min(...lines.map(l => fit(l, ah, colW * 0.8)));
    lines.forEach((l, i) => { print += text(xa + colW * (i + 0.5), (ya + yb) / 2, l, { size: fs, fill: '#eef2fb', weight: 600, rotate: -90 }); });
  }

  const tcx = sx + d + gap + d / 2, tcy = sy + d / 2, ring = Math.max(0.2, d * 0.04);
  const vent = d >= 6.3 ? `<path d="M${r(tcx - d * 0.27)} ${r(tcy)}h${r(d * 0.54)}M${r(tcx)} ${r(tcy - d * 0.27)}v${r(d * 0.54)}" stroke="#7a8087" stroke-width="${r(d * 0.025)}"/>` : '';
  const lbl = Math.max(0.62, 3.4 * k);
  const body = `
  ${leadPair([xN], sy + h - 0.3, sy + h + lenNeg, id.metal, lw)}${leadPair([xP], sy + h - 0.3, sy + h + lenPos, id.metal, lw)}
  <rect x="${r(sx + 0.35)}" y="${r(sy + h - 0.3)}" width="${r(d - 0.7)}" height="0.45" rx="0.12" fill="#2a2a2a"/>
  <path d="${can}" fill="${sleeve}"/>
  <g clip-path="url(#${id.clip})">
    <rect x="${r(sX)}" y="${r(sy)}" width="${r(sW)}" height="${r(h)}" fill="${stripeC}"/>${minus}
    <rect x="${r(sx)}" y="${r(sy)}" width="${r(d)}" height="0.35" fill="#000" opacity=".28"/>
    <rect x="${r(sx)}" y="${r(gy - 0.13)}" width="${r(d)}" height="0.26" fill="#000" opacity=".4"/>
    <rect x="${r(sx)}" y="${r(gy + 0.13)}" width="${r(d)}" height="0.14" fill="#fff" opacity=".2"/>
    ${print}
    <rect x="${r(sx)}" y="${r(sy)}" width="${r(d)}" height="${r(h)}" fill="url(#${id.shade})"/>
  </g>
  <path d="${can}" fill="none" class="ol" stroke-width="${r(k * 0.22)}"/>
  <circle cx="${r(tcx)}" cy="${r(tcy)}" r="${r(d / 2)}" fill="${sleeve}" class="ol" stroke-width="${r(k * 0.22)}"/>
  <circle cx="${r(tcx)}" cy="${r(tcy)}" r="${r(d / 2 - ring)}" fill="url(#${id.top})"/>${vent}
  ${label(tcx, sy + d + lbl * 1.1, 'top', lbl)}
  ${label(xN, sy + h + lenNeg + lbl * 0.9, '−', lbl * 1.25, { weight: 600 })}
  ${label(xP, sy + h + lenPos + lbl * 0.9, '+', lbl * 1.25, { weight: 600 })}`;
  const defs = `<clipPath id="${id.clip}"><path d="${can}"/></clipPath>${metalGradient(id.metal, 'h')}${cylinderShade(id.shade, 'h', 1.1)}${radialMetal(id.top)}`;
  return drawing(W, H, { surface: 'bb', defs, body, title, dim });
}

function drawMLCC({ pkg, color, title, dim }) {
  const c = CHIP[pkg], m = Math.max(0.45, c.l * 0.28);
  const W = Math.max(c.l + 2 * m, 4.2), k = W / 100, ls = Math.max(0.29, 6 * k);
  const H = c.w + 2 * m + ls;
  const x = (W - c.l) / 2, y = m, metal = uid('m');
  const body = `
  <rect x="${r(x)}" y="${r(y)}" width="${c.l}" height="${c.w}" fill="${color}" rx="0.03" class="ol" stroke-width="${r(k * 0.3)}"/>
  <rect x="${r(x)}" y="${r(y)}" width="${c.t}" height="${c.w}" fill="url(#${metal})"/>
  <rect x="${r(x + c.l - c.t)}" y="${r(y)}" width="${c.t}" height="${c.w}" fill="url(#${metal})"/>
  ${label(W / 2, y + c.w + m * 0.55 + ls * 0.5, `${pkg} (${c.l} × ${c.w} mm)`, ls, { cls: 'silk' })}`;
  return drawing(W, H, { surface: 'pcb', defs: metalGradient(metal, 'v'), body, title, dim });
}

function drawTantalum({ cs, lines, title, dim }) {
  const m = 1.0, W = cs.l + 2 * m + 0.8, H = cs.w + 2 * m, k = W / 100;
  const x0 = (W - cs.l) / 2, y0 = m, cy = y0 + cs.w / 2, metal = uid('m'), clip = uid('c');
  const tabH = cs.w * 0.56, bandW = cs.l * 0.15;
  const tx0 = x0 + bandW + 0.15, tx1 = x0 + cs.l - 0.15, aw = tx1 - tx0;
  let print = '';
  if (lines.length === 2 && cs.w >= 2.5) {
    const fs = Math.min(fit(lines[0], aw * 0.85, cs.w * 0.3), fit(lines[1], aw * 0.85, cs.w * 0.3));
    print = text((tx0 + tx1) / 2, cy - fs * 0.6, lines[0], { size: fs, fill: '#3a2705', weight: 700 })
          + text((tx0 + tx1) / 2, cy + fs * 0.65, lines[1], { size: fs, fill: '#3a2705', weight: 700 });
  } else {
    const s = lines.join(' ');
    print = text((tx0 + tx1) / 2, cy, s, { size: fit(s, aw * 0.9, cs.w * 0.42), fill: '#3a2705', weight: 700 });
  }
  const box = `<rect x="${r(x0)}" y="${r(y0)}" width="${cs.l}" height="${cs.w}" rx="0.15"/>`;
  const body = `
  <rect x="${r(x0 - 0.4)}" y="${r(cy - tabH / 2)}" width="1" height="${r(tabH)}" fill="url(#${metal})"/>
  <rect x="${r(x0 + cs.l - 0.6)}" y="${r(cy - tabH / 2)}" width="1" height="${r(tabH)}" fill="url(#${metal})"/>
  <g fill="#e3ad27">${box}</g>
  <g clip-path="url(#${clip})"><rect x="${r(x0)}" y="${r(y0)}" width="${r(bandW)}" height="${cs.w}" fill="#7a4c12"/></g>
  <g fill="none" class="ol" stroke-width="${r(k * 0.3)}">${box}</g>
  ${print}
  ${label(x0 - 0.75, cy, '+', 5 * k, { cls: 'silk', weight: 600 })}`;
  return drawing(W, H, { surface: 'pcb', defs: `${metalGradient(metal, 'v')}<clipPath id="${clip}">${box}</clipPath>`, body, title, dim });
}

function drawSMDAlu({ d, top, bottom, title, dim }) {
  const s = d + 0.4, tl = Math.max(0.9, d * 0.12), th = Math.max(0.6, d * 0.16), m = 1.0;
  const W = s + 2 * tl + 2 * m, H = s + 2 * m, k = W / 100;
  const bx = m + tl, by = m, cx = bx + s / 2, cy = by + s / 2, c = s * 0.2, R = d / 2;
  const metal = uid('m'), can = uid('t');
  const base = `M${r(bx)} ${r(by)}H${r(bx + s - c)}L${r(bx + s)} ${r(by + c)}V${r(by + s - c)}L${r(bx + s - c)} ${r(by + s)}H${r(bx)}Z`;
  const P = a => `${r(cx + R * Math.cos(a * Math.PI / 180))} ${r(cy + R * Math.sin(a * Math.PI / 180))}`;
  const fs = Math.min(fit(top, R * 1.1, R * 0.42), fit(bottom, R * 1.1, R * 0.42));
  const tx = cx + R * 0.14;
  const body = `
  <rect x="${r(bx - tl)}" y="${r(cy - th / 2)}" width="${r(tl + 0.4)}" height="${r(th)}" fill="url(#${metal})"/>
  <rect x="${r(bx + s - 0.4)}" y="${r(cy - th / 2)}" width="${r(tl + 0.4)}" height="${r(th)}" fill="url(#${metal})"/>
  <path d="${base}" fill="#1e1e1e" class="ol-light" stroke-width="${r(k * 0.25)}"/>
  <circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R)}" fill="url(#${can})" class="ol" stroke-width="${r(k * 0.25)}"/>
  <path d="M${P(118)}A${r(R)} ${r(R)} 0 0 1 ${P(242)}Z" fill="#161616"/>
  ${text(tx, cy - fs * 0.62, top, { size: fs, fill: '#1d2126', weight: 700 })}
  ${text(tx, cy + fs * 0.68, bottom, { size: fs, fill: '#1d2126', weight: 700 })}
  ${label(bx - tl - 0.45, cy - th, '−', 5 * k, { cls: 'silk', weight: 600 })}
  ${label(bx + s + tl + 0.45, cy - th, '+', 5 * k, { cls: 'silk', weight: 600 })}`;
  return drawing(W, H, { surface: 'pcb', defs: metalGradient(metal, 'v') + radialMetal(can), body, title, dim });
}

// ---------------------------------------------------------------- parts

function codeNotes(cc, pF) {
  const notes = [cc.read];
  if (cc.code && cc.e === 0) {
    notes.push(`Careful: “${cc.code}” is ${formatFarads(pF)}, not ${cc.code} pF. The last digit counts zeros. Values under 100 pF are also often printed plainly, as “${cc.m}”.`);
  }
  return notes;
}

function discPart(pF, userV) {
  const cc = ceramicCode(pF), L = ceramicTolLetter(pF);
  let level = AV.disc(pF);
  if (!cc.exact) level = worst(level, ['rare', 'Ceramic codes hold 2 significant digits; ceramics come in E6/E12 steps, so this exact value is unusual.']);
  const d = pF <= 1000 ? 5 : pF <= 22000 ? 6 : pF <= 1e5 ? 7.5 : 10;
  const sub = userV ? `${L} ${markV(userV)}` : L;
  const fig = drawDisc({ code: cc.code || '?', sub, d, pitch: d <= 5 ? 2.54 : 5.08, title: `${formatFarads(pF)} ceramic disc capacitor`, dim: level[0] === 'none' });
  return part({
    title: 'Ceramic disc',
    size: `About Ø${d} mm, leads ${d <= 5 ? '2.54' : '5.08'} mm apart`,
    level, fig,
    notes: [
      ...codeNotes(cc, pF),
      `The letter is tolerance: ${L} means ${tolText(L)}. You may also see K, M or Z.`,
      pF <= 1000 ? 'Small values are usually C0G (NP0): stable and low-loss.' : 'Larger values are usually X7R, Y5V or Z5U: the capacitance drifts with temperature and voltage.',
      'Not polarized: it can go in either way round.',
    ],
    search: `${ascii(formatFarads(pF))} ${userV || 50}V ceramic disc capacitor`,
  });
}

function dippedPart(pF, userV) {
  const V = userV || typicalV('dipped', pF), uF = pF / 1e6;
  const cc = ceramicCode(pF), L = ceramicTolLetter(pF);
  let level = AV.dipped(pF, V);
  if (!cc.exact) level = worst(level, ['rare', 'Ceramics come in E6/E12 steps, so this exact value is unusual.']);
  const [w, h, pitch] = uF <= 1 ? [4, 4.5, 2.54] : uF <= 10 ? [5, 6, 5.08] : [7.5, 7.5, 5.08];
  const fig = drawDipped({ code: cc.code || '?', sub: L, w, h, pitch, title: `${formatFarads(pF)} leaded multilayer ceramic capacitor`, dim: level[0] === 'none' });
  return part({
    title: 'Multilayer ceramic, dipped',
    size: `About ${w} × ${h} mm, leads ${pitch} mm apart, rated ${fmtV(V)}`,
    level, fig,
    notes: [
      'Same picofarad code as the disc, printed very small. A loupe helps.',
      'Look-alike: dipped tantalum capacitors are also small colored blobs, but they are polarized and marked with a +.',
      'Not polarized.',
    ],
    search: `${ascii(formatFarads(pF))} ${fmtNum(V)}V radial MLCC capacitor`,
  });
}

function aluPart(pF, userV) {
  const V = userV || typicalV('alu', pF), uF = pF / 1e6;
  const level = AV.alu(pF, V);
  const can = RADIAL_CANS.find(c => uF * V <= c.maxCV);
  const lines = [`${fmtNum(uF)}µF`, markV(V), '105°C'];
  const fig = drawRadial({ ...can, lines, title: `${formatFarads(pF)} ${fmtV(V)} radial electrolytic capacitor`, dim: level[0] === 'none' });
  const notes = [
    'The value is printed in plain µF, with the maximum voltage. No code to decode.',
    '<strong>Polarized.</strong> The stripe of − signs marks the negative lead, which is also the shorter one.',
    `${fmtV(V)} is the most it can take. Pick a rating comfortably above your circuit’s voltage.`,
    `Size grows with µF × V. This one is about Ø${can.d} × ${can.h} mm.`,
  ];
  if (can.snap) notes.push('Cans this big usually have snap-in or screw terminals instead of wire leads.');
  return part({
    title: 'Aluminum electrolytic, radial',
    size: `About Ø${can.d} × ${can.h} mm, leads ${can.p} mm apart, rated ${fmtV(V)}`,
    level, fig, notes,
    search: `${ascii(formatFarads(pF))} ${fmtNum(V)}V radial electrolytic capacitor`,
  });
}

function mlccPart(pF, userV) {
  const V = userV || typicalV('mlcc', pF);
  const level = AV.mlcc(pF, V);
  const pkg = mlccPackage(pF, V), diel = dielectric(pF);
  const fig = drawMLCC({ pkg, color: diel === 'C0G' ? '#c9b993' : '#9a7a50', title: `${formatFarads(pF)} ceramic chip capacitor, ${pkg}`, dim: level[0] === 'none' });
  const notes = [
    '<strong>Unmarked.</strong> Ceramic chip capacitors carry no printing at all. Keep them in their labeled tape, or measure with an LCR meter or smart tweezers.',
    'Body color depends on the maker and dielectric, not the value.',
  ];
  if (pF >= 1e6) notes.push('X5R and X7R parts lose capacitance under DC voltage. A high-value part in a small case can measure half its rating, or less, at its working voltage. Check the maker’s DC-bias curve.');
  notes.push('Not polarized.');
  return part({
    title: 'Multilayer ceramic chip (MLCC)',
    size: `${pkg} (${CHIP[pkg].metric} metric), ${CHIP[pkg].l} × ${CHIP[pkg].w} mm, typically ${diel}, rated ${fmtV(V)}`,
    level, fig, notes,
    search: `${ascii(formatFarads(pF))} ${fmtNum(V)}V ${pkg} capacitor`,
  });
}

function tantPart(pF, userV) {
  const V = userV || typicalV('tant', pF), uF = pF / 1e6;
  const level = AV.tant(pF, V);
  const cs = TANTALUM_CASES.find(c => uF * V <= c.maxCV) || TANTALUM_CASES[TANTALUM_CASES.length - 1];
  const cc = ceramicCode(pF), vc = voltageCode(V);
  const vmark = vc && vc.ta ? vc.ta : markV(V);
  const fig = drawTantalum({ cs, lines: [cc.code || '?', vmark], title: `${formatFarads(pF)} ${fmtV(V)} tantalum chip capacitor`, dim: level[0] === 'none' });
  const notes = [
    `“${cc.code}” is the same picofarad code as on ceramics. ${cc.read}`,
    vc && vc.ta ? `“${vc.ta}” is the voltage code: ${vc.ta} = ${fmtV(V)} on AVX and Kemet parts. Letters vary by maker, so confirm with the datasheet.` : `The voltage is printed as a number.`,
    '<strong>Polarized, and the opposite of aluminum:</strong> the band marks the positive end.',
    'Reversed or over-volted tantalums can fail short and burn. A common rule is to use them at no more than half their rated voltage.',
  ];
  return part({
    title: 'Tantalum chip',
    size: `Case ${cs.id} (EIA ${cs.eia}), ${cs.l} × ${cs.w} mm, rated ${fmtV(V)}`,
    level, fig, notes,
    search: `${ascii(formatFarads(pF))} ${fmtNum(V)}V tantalum capacitor`,
  });
}

function smdAluPart(pF, userV) {
  const V = userV || typicalV('smdalu', pF), uF = pF / 1e6;
  const level = AV.smdalu(pF, V);
  const can = SMD_CANS.find(c => uF * V <= c.maxCV) || SMD_CANS[SMD_CANS.length - 1];
  const vc = voltageCode(V);
  const top = fmtNum(uF);
  const fig = drawSMDAlu({ d: can.d, top, bottom: markV(V), title: `${formatFarads(pF)} ${fmtV(V)} SMD aluminum electrolytic, top view`, dim: level[0] === 'none' });
  const notes = [
    `The number is the value in µF, not a code: “${top}” means ${fmtNum(uF)} µF.`,
    vc ? `Some makers print a voltage letter instead of the number: ${vc.eia[1]} = ${fmtV(V)}.` : '',
    '<strong>Polarized.</strong> The black half-moon marks the negative side. The plastic base has its corners cut on the positive side.',
  ].filter(Boolean);
  return part({
    title: 'Aluminum electrolytic, SMD can',
    size: `Ø${can.d} × ${can.h} mm can on a plastic base, top view, rated ${fmtV(V)}`,
    level, fig, notes,
    search: `${ascii(formatFarads(pF))} ${fmtNum(V)}V SMD aluminum electrolytic`,
  });
}

// ---------------------------------------------------------------- reference

function capReference() {
  const pol = [
    ['Radial aluminum electrolytic', 'Stripe with − signs, shorter lead', 'Negative'],
    ['SMD aluminum electrolytic', 'Black half-moon on top, uncut base corners', 'Negative'],
    ['Tantalum (chip or dipped)', 'Band at one end, or a +', 'Positive'],
    ['Ceramic, film', 'None', 'Not polarized'],
  ];
  const codes = ['101', '102', '103', '104', '105', '106'];
  const volts = VOLTAGE_CODES.filter(c => c.v <= 100);
  return `<section class="ref">
  <h2>Reference</h2>
  <div class="ref-grid">
    <div class="span2">
      <h3>Polarity marks</h3>
      <table class="ref-table"><thead><tr><th>Part</th><th>Mark</th><th>Marks the</th></tr></thead>
      <tbody>${pol.map(p => `<tr><td>${p[0]}</td><td>${p[1]}</td><td>${p[2]}</td></tr>`).join('')}</tbody></table>
    </div>
    <div>
      <h3>Picofarad codes</h3>
      <table class="ref-table"><thead><tr><th>Code</th><th>Value</th></tr></thead>
      <tbody>${codes.map(c => `<tr><td><span class="code">${c}</span></td><td>${link(`/capacitor/${rkmFarads(decodeCapCode(c))}`, formatFarads(decodeCapCode(c)))}</td></tr>`).join('')}</tbody></table>
    </div>
    <div>
      <h3>Tolerance letters</h3>
      <table class="ref-table"><tbody>${CAP_TOL_LETTERS.map(([l, t]) => `<tr><td><span class="code">${l}</span></td><td>${t}</td></tr>`).join('')}</tbody></table>
    </div>
    <div>
      <h3>Voltage codes</h3>
      <table class="ref-table"><thead><tr><th>Volts</th><th>2-char</th><th>Tantalum</th></tr></thead>
      <tbody>${volts.map(c => `<tr><td class="val">${fmtNum(c.v)} V</td><td><span class="code">${c.eia}</span></td><td>${c.ta ? `<span class="code">${c.ta}</span>` : ''}</td></tr>`).join('')}</tbody></table>
    </div>
  </div>
</section>`;
}

// ---------------------------------------------------------------- page

export function capacitorPage(parsed, extra) {
  const pF = parsed.pF;
  const userV = parseVoltage(extra);
  const facts = [];
  const eq = capEquivalents(pF);
  const cc = ceramicCode(pF);
  const others = eq.filter(e => e !== formatFarads(pF));
  const same = others.length ? `Same as ${others.map(e => `<span class="code">${esc(e)}</span>`).join(' and ')}. ` : '';
  facts.push(`<p class="writes">${same}${cc.code ? `Printed code <span class="code">${cc.code}</span> on ceramics and tantalums.` : ''}</p>`);
  if (inSeries(pF, SERIES.E6)) facts.push('<p>Standard value (E6), the most common capacitor steps.</p>');
  else if (inSeries(pF, SERIES.E12)) facts.push('<p>Standard value (E12).</p>');
  else {
    const n = nearestInSeries(pF, SERIES.E12);
    facts.push(`<p class="warn">Not a standard capacitor value. Nearest E12: ${link(`/capacitor/${rkmFarads(n)}${userV ? '/' + markV(userV) : ''}`, formatFarads(n))}.</p>`);
  }
  for (const n of parsed.notes) facts.push(`<p class="note">${n.text}</p>`);
  if (userV) facts.push(`<p>All parts shown rated ${fmtV(userV)}.</p>`);
  else if (extra) facts.push(`<p class="note">Ignored “${esc(extra)}”: the optional last part is a voltage, like 16V or 6V3.</p>`);
  else facts.push(`<p>No voltage given, so each part shows a typical rating for this value. Add one to the address, like ${link(`/capacitor/${rkmFarads(pF)}/16V`, `/capacitor/${rkmFarads(pF)}/16V`)}.</p>`);

  const tht = discPart(pF, userV) + dippedPart(pF, userV) + aluPart(pF, userV);
  const smt = mlccPart(pF, userV) + tantPart(pF, userV) + smdAluPart(pF, userV);
  return {
    title: `${formatFarads(pF)} capacitor`,
    headline: `${headline(formatFarads(pF))}<span class="hl-kind">capacitor</span>`,
    facts: facts.join(''),
    tht: paneHTML('tht', tht),
    smt: paneHTML('smt', smt),
    reference: capReference(),
  };
}

/** Suggestions when a capacitance has no unit. */
export function unitlessHelp(parsed) {
  const s = parsed.digits;
  const opts = ['p', 'n', 'u'].map(u => link(`/capacitor/${s}${u}`, `${s} ${u === 'u' ? 'µ' : u}F`));
  let code = '';
  if (/^\d{3}$/.test(s) && Number(s[2]) <= 7 && s[0] !== '0') {
    const v = decodeCapCode(s);
    code = `<p>If “${esc(s)}” is printed on the part, it’s a code: ${link(`/capacitor/${rkmFarads(v)}`, formatFarads(v))}.</p>`;
  }
  return `<p>Did you mean ${opts.slice(0, -1).join(', ')} or ${opts[opts.length - 1]}?</p>${code}`;
}
