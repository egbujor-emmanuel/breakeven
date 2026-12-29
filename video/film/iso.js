// Solid blocks for the film, drawn the way the site draws its word: ink lines, hatching on the shaded side, blue for the one that matters.
const NS = 'http://www.w3.org/2000/svg', K = 0.866, INK = '#14161c', HOT = '#1f43ff', PAPER = '#ffffff';
const el = (n, o = {}, to) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(o)) e.setAttribute(k, v); to?.append(e); return e; };
export const sheet = to => { const s = el('svg', { width: 1280, height: 720, viewBox: '0 0 1280 720', style: 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none' }); to.append(s); return s; };
/** A block standing with its left corner at x, y. `rise(h, hot)` redraws it; whatever rides on it moves with its top. */
export function block(svg, { x, y, u, w = 2, d = 2, h = 0.5, hot = 0, step = 0.17, text = '', size = 40, id }) {
  const at = (a, b, z) => [x + u * K * (a + b), y + u * (0.5 * (b - a) - z)], pts = l => l.map(p => at(...p).map(v => v.toFixed(2)).join()).join(' '), g = el('g', id ? { id } : {}, svg);
  const line = { 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, left = el('polygon', { fill: PAPER, ...line }, g), hatch = el('path', { fill: 'none', 'stroke-width': 1.25 }, g), right = el('polygon', { fill: PAPER, ...line }, g), top = el('polygon', { ...line }, g);
  const word = text ? el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', style: `font:500 ${size}px Spline` }, g) : null; if (word) word.textContent = text;
  const rider = el('g', {}, g), tint = gsap.utils.interpolate(INK, HOT), face = gsap.utils.interpolate(PAPER, HOT), ink = gsap.utils.interpolate(INK, PAPER), b = { g, rider, h, hot };
  b.draw = () => {
    const z = Math.max(0.02, b.h), c = tint(b.hot); left.setAttribute('points', pts([[0, 0, 0], [0, d, 0], [0, d, z], [0, 0, z]])); right.setAttribute('points', pts([[0, d, 0], [w, d, 0], [w, d, z], [0, d, z]])); top.setAttribute('points', pts([[0, 0, z], [w, 0, z], [w, d, z], [0, d, z]]));
    let p = ''; for (let k = step; k < d + z; k += step) { const z0 = Math.max(0, k - d), z1 = Math.min(z, k); if (z1 - z0 > 0.01) { const a = at(0, k - z0, z0), e = at(0, k - z1, z1); p += `M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${e[0].toFixed(2)} ${e[1].toFixed(2)}`; } }
    hatch.setAttribute('d', p); for (const e of [left, hatch, right, top]) e.setAttribute('stroke', c); top.setAttribute('fill', face(b.hot));
    const m = at(w / 2, d / 2, z); if (word) { word.setAttribute('transform', `matrix(.866 -.5 .866 .5 ${m[0]} ${m[1]})`); word.setAttribute('fill', ink(b.hot)); } rider.setAttribute('transform', `translate(${m[0]} ${m[1]})`);
  };
  b.to = (t, h2, hot2, when, o = {}) => t.to(b, { h: h2, hot: hot2, duration: 0.55, ease: 'back.out(1.6)', onUpdate: b.draw, ...o }, when);
  b.draw(); return b;
}
let n = 0;
/** A person, as plain as a game piece. */
export function person(to, x = 0, y = 0, s = 1) {
  const id = `cut${n++}`, g = el('g', { transform: `translate(${x} ${y}) scale(${s})` }, to), body = 'M-40 0C-40-74-25-112 0-112S40-74 40 0A40 20 0 0 1-40 0Z', line = { stroke: INK, 'stroke-width': 2.4 / s };
  const clip = el('clipPath', { id }, g); el('path', { d: 'M-40 0C-40-74-25-112 0-112C-16-84-14-30-12 19A40 20 0 0 1-40 0Z' }, clip); el('path', { d: 'M-14-166A29 29 0 0 0-10-111A40 40 0 0 1-14-166Z' }, clip);
  el('path', { d: body, fill: PAPER, ...line }, g); el('circle', { cx: 0, cy: -138, r: 29, fill: PAPER, ...line }, g);
  let d = ''; for (let k = -220; k < 60; k += 7) d += `M-60 ${k}L20 ${k + 46}`; el('path', { d, stroke: INK, 'stroke-width': 1.3 / s, 'clip-path': `url(#${id})` }, g); return g;
}
export const key = (to, x, y) => { const g = el('g', { transform: `translate(${x} ${y})`, fill: 'none', 'stroke-linejoin': 'round' }, to); el('path', { d: 'M-5-78V0H5V-12H20V-24H5V-34H15V-46H5V-78Z', fill: PAPER, stroke: INK, 'stroke-width': 2.4 }, g); el('path', { d: 'M0-128A25 25 0 1 1 0-78A25 25 0 1 1 0-128ZM0-114A11 11 0 1 0 0-92A11 11 0 1 0 0-114Z', fill: HOT, stroke: HOT, 'stroke-width': 2.4 }, g); return g; };
export const coins = (to, x, y, many = 5) => { const g = el('g', { transform: `translate(${x} ${y})`, stroke: INK, 'stroke-width': 2.2 }, to); for (let i = 0; i < many; i++) { const b = -i * 13; el('path', { d: `M-30 ${b - 13}V${b}A30 15 0 0 0 30 ${b}V${b - 13}`, fill: PAPER }, g); el('ellipse', { cx: 0, cy: b - 13, rx: 30, ry: 15, fill: i === many - 1 ? HOT : PAPER, ...(i === many - 1 ? { stroke: HOT } : {}) }, g); } return g; };
