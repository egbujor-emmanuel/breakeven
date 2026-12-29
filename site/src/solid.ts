/**
 * The word BREAK EVEN as a solid, drawn like a technical drawing.
 * Adapted from "Isometric Portfolio Template" by Kedhareswer Naidu (MIT, see THIRD_PARTY.md): the letter
 * shapes, the camera, the hatching, the opening and the fold into the header are theirs. What the blocks
 * mean is ours: a block stands above the others for each amount that came out different, and the
 * measuring line gives that amount.
 */
export interface Block { /** 0 to 1, from the size of the amount. */ size: number; amount: string; label: string }
export type Shape = { kind: 'level' } | { kind: 'raised'; blocks: readonly Block[] } | { kind: 'stopped' }
export interface Solid { show: (s: Shape) => void; working: (on: boolean) => void; recolor: () => void; stop: () => void }
type Pt = readonly [number, number]
interface Letter { x: number; y: number; loops: readonly (readonly Pt[])[] }
interface Pose { yaw: number; pitch: number; u: number; x: number; y: number; z: number }
interface Live { h: number; to: number; hot: number; hotTo: number; dim: number; lift: number }

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3), span = (t: number, a: number, b: number): number => clamp((t - a) / (b - a))

// Letters on a 4 x 5 grid, one stroke wide. Outer loops run clockwise and holes the other way.
const GLYPHS: Record<string, string> = {
  A: '1.1,0 2.9,0 4,1.1 4,5 3,5 3,3.6 1,3.6 1,5 0,5 0,1.1|1.5,1 1,1.5 1,2.6 3,2.6 3,1.5 2.5,1',
  B: '0,0 2.9,0 3.8,0.9 3.8,1.8 3.2,2.4 4,3.2 4,4 3,5 0,5|1,1 1,2 2.4,2 2.8,1.6 2.8,1.3 2.5,1|1,2.9 1,4 2.6,4 3,3.6 3,3.3 2.6,2.9',
  E: '0,0 4,0 4,1 1,1 1,2 3.4,2 3.4,3 1,3 1,4 4,4 4,5 0,5',
  K: '0,0 1,0 1,1.75 2.6,0 4,0 1.71,2.5 4,5 2.6,5 1,3.25 1,5 0,5',
  N: '0,0 1.1,0 3,3 3,0 4,0 4,5 2.9,5 1,2 1,5 0,5',
  R: '0,0 2.9,0 4,1.1 4,2.2 3,3.2 4,5 2.8,5 1.8,3.2 1,3.2 1,5 0,5|1,1 1,2.2 2.6,2.2 3,1.8 3,1.4 2.6,1',
  V: '0,0 1.1,0 2,3.2 2.9,0 4,0 2.6,5 1.4,5',
}
const row = (word: string, y: number, from: number): Letter[] => [...word].map((c, i) => ({ x: from + i * 5, y, loops: GLYPHS[c]!.split('|').map((l) => l.split(' ').map((p) => p.split(',').map(Number) as unknown as Pt)) }))
const LETTERS: readonly Letter[] = [...row('BREAK', 0, 0), ...row('EVEN', 6, 0)], WIDE = 24, DEEP = 11, FRONT = 5
/** Which block goes up first: the front row has clear paper beside it for the measuring line. */
const TURNS = [6, 2, 8, 0, 5, 3, 7, 1, 4] as const
const BASE = 1.4, TOP = 4.4, FLAT = 0.12, YAW = Math.PI / 4, PITCH = Math.asin(Math.tan(Math.PI / 6))
const T = { trace: 0.1, tip: 0.75, ready: 1.2, end: 2.7 }

function camera(p: Pose) {
  const ca = Math.cos(p.yaw), sa = Math.sin(p.yaw), sp = Math.sin(p.pitch), cp = Math.cos(p.pitch), mx = WIDE / 2, my = DEEP / 2
  return { u: p.u, ca, sa, cp, at: (x: number, y: number, z: number): Pt => [p.x + p.u * ((x - mx) * ca + (y - my) * sa), p.y + p.u * ((-(x - mx) * sa + (y - my) * ca) * sp - (z - p.z) * cp)], depth: (l: Letter) => -l.x * sa + l.y * ca }
}
type Camera = ReturnType<typeof camera>
/** The largest unit that fits the word, `h` high, inside a box. */
const fit = (h: number, w: number, tall: number): number => Math.min(w / ((WIDE + DEEP) * Math.SQRT1_2), tall / ((WIDE + DEEP) * Math.SQRT1_2 * Math.sin(PITCH) + h * Math.cos(PITCH)))

interface Wall { a: Pt; b: Pt; n: Pt; t: number; first: boolean; last: boolean; z: number }
/** Visible walls of one letter, cut at unit steps and sorted far to near. */
function walls(l: Letter, ca: number, sa: number): Wall[] {
  const out: Wall[] = []
  for (const loop of l.loops) loop.forEach((p, i) => {
    const q = loop[(i + 1) % loop.length]!, dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), n: Pt = [dy / len, -dx / len]
    if (-n[0] * sa + n[1] * ca <= 0.001) return
    const k = Math.max(1, Math.ceil(len))
    for (let s = 0; s < k; s++) {
      const a: Pt = [l.x + p[0] + (dx * s) / k, l.y + p[1] + (dy * s) / k], b: Pt = [l.x + p[0] + (dx * (s + 1)) / k, l.y + p[1] + (dy * (s + 1)) / k]
      out.push({ a, b, n, t: (a[0] * dx + a[1] * dy) / len, first: s === 0, last: s === k - 1, z: -((a[0] + b[0]) / 2) * sa + ((a[1] + b[1]) / 2) * ca })
    }
  })
  return out.sort((m, k) => m.z - k.z)
}
/** Ends of the hatch lines that cross a wall `len` long and `h` high. */
function hatch(t: number, len: number, h: number, step: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = []
  for (let k = Math.ceil(t / step); k * step < t + len + h; k++) { const c = k * step, z0 = Math.max(0, c - t - len), z1 = Math.min(h, c - t); if (z1 - z0 > 0.004) out.push([c - z0 - t, z0, c - z1 - t, z1]) }
  return out
}
/** A pressed letter dips and the dip travels outwards, one letter at a time. */
const ripple = (age: number, distance: number): number => { const x = (age - distance * 0.085) / 0.62; return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * easeOut(x)) * Math.pow(0.62, distance) }
type Rgb = readonly [number, number, number]
/** Reads #ffffff, and the #fff a build shortens it to. */
const rgb = (h: string): Rgb => { const s = h.length < 7 ? [...h.slice(1)].map((c) => c + c).join('') : h.slice(1); return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as unknown as Rgb }
const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => Math.round(lerp(v, b[i]!, t))) as unknown as Rgb
const css = (c: Rgb): string => `rgb(${c.join(',')})`
interface Ink { paper: Rgb; ink: Rgb; dim: Rgb; hot: Rgb }
interface Look { solid: number; hatchA: number; step: number; line: number }

function drawLetter(ctx: CanvasRenderingContext2D, l: Letter, h: number, hot: number, cam: Camera, c: Ink, o: Look): void {
  const col = css(mix(c.ink, c.hot, hot)), seg = (a: Pt, b: Pt) => { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]) }
  if (h * cam.cp * cam.u > 0.4) for (const w of walls(l, cam.ca, cam.sa)) {
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), ux = (w.b[0] - w.a[0]) / len, uy = (w.b[1] - w.a[1]) / len, pad = 0.4 / cam.u // hides the seam between two cuts of one wall
    const a: Pt = w.first ? w.a : [w.a[0] - ux * pad, w.a[1] - uy * pad], b: Pt = w.last ? w.b : [w.b[0] + ux * pad, w.b[1] + uy * pad]
    ctx.beginPath(); [cam.at(a[0], a[1], 0), cam.at(b[0], b[1], 0), cam.at(b[0], b[1], h), cam.at(a[0], a[1], h)].forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath()
    ctx.fillStyle = css(mix(c.paper, c.ink, o.solid)); ctx.fill()
    const shade = -w.n[0]
    if (shade > 0.2 && o.hatchA > 0.01) {
      ctx.beginPath(); for (const s of hatch(w.t, len, h, o.step * (shade > 0.9 ? 1 : 2))) seg(cam.at(w.a[0] + ux * s[0], w.a[1] + uy * s[0], s[1]), cam.at(w.a[0] + ux * s[2], w.a[1] + uy * s[2], s[3]))
      ctx.globalAlpha = o.hatchA; ctx.strokeStyle = col; ctx.lineWidth = o.line * 0.62; ctx.stroke(); ctx.globalAlpha = 1
    }
    ctx.beginPath(); seg(cam.at(w.a[0], w.a[1], 0), cam.at(w.b[0], w.b[1], 0))
    if (w.first) seg(cam.at(w.a[0], w.a[1], 0), cam.at(w.a[0], w.a[1], h)); if (w.last) seg(cam.at(w.b[0], w.b[1], 0), cam.at(w.b[0], w.b[1], h))
    ctx.strokeStyle = col; ctx.lineWidth = o.line; ctx.stroke()
  }
  ctx.beginPath(); for (const loop of l.loops) { loop.forEach((p, i) => { const q = cam.at(l.x + p[0], l.y + p[1], h); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]) }); ctx.closePath() }
  ctx.fillStyle = css(mix(mix(c.paper, c.ink, o.solid), c.hot, hot)); ctx.fill('evenodd'); ctx.strokeStyle = col; ctx.lineWidth = o.line; ctx.stroke()
}

/** Runs the drawn word over the whole page: opening, result, folding into the header, standing up at the end. */
export function runSolid(canvas: HTMLCanvasElement, onReady: () => void): Solid {
  const q = (s: string) => document.querySelector(s) as HTMLElement, ctx = canvas.getContext('2d')!, root = document.documentElement
  const stage = q('.stage'), title = q('.title'), lede = q('.lede'), hint = q('.hint'), slot = q('.slot'), stand = q('.stand'), foot = q('.foot'), name = q('.name')
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let W = 0, H = 0, D = 1, head = 64, raf = 0, last = 0, clock = still ? T.end : 0, ready = false, colors: Ink, box = { x: 0, y: 0, w: 1, h: 1 }, heroU = 30, gap: Pt = [0, 1], floor = 0, dockU = 2.7
  let p = 0, f = 0, hover = -1, shape: Shape = { kind: 'level' }, cam: Camera | null = null, where = 'hero', busy = false, beat = 0, turn = 0
  let keep: { x: number; y: number; w: number; h: number }[] = [], pings: { i: number; t: number }[] = [], drag: { i: number; y: number; id: number } | null = null
  const live: Live[] = LETTERS.map((_, i) => ({ h: still ? BASE : 0, to: BASE, hot: i >= FRONT ? 1 : 0, hotTo: i >= FRONT ? 1 : 0, dim: 0, lift: 0 }))
  const rel = (e: Element) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }
  const blockOf = (i: number): Block | undefined => (shape.kind === 'raised' ? shape.blocks[TURNS.indexOf(i as 0)] : undefined)

  const recolor = () => { const s = getComputedStyle(root), v = (k: string) => rgb(s.getPropertyValue(k).trim()); colors = { paper: v('--paper'), ink: v('--ink'), dim: v('--dim'), hot: v('--hot') } }
  const measure = () => {
    W = root.clientWidth; H = canvas.offsetHeight; D = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(W * D); canvas.height = Math.round(H * D)
    head = q('.head').offsetHeight; dockU = W < 700 ? 2.2 : 2.7
    const gut = parseFloat(getComputedStyle(stage).paddingLeft), narrow = W < 900, top = narrow ? title.offsetTop + title.offsetHeight + 6 : head + 22, bottom = narrow ? lede.offsetTop - 14 : hint.offsetTop - 12
    keep = [...document.querySelectorAll<HTMLElement>('.title, .lede, .hint')].map((e) => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }))
    box = { x: gut, y: top, w: W - gut * 2, h: Math.max(90, bottom - top) }; gap = [title.offsetTop + title.offsetHeight + 14, lede.offsetTop - 14]; floor = bottom + 4
    heroU = fit(BASE + (narrow ? 1.4 : 0.8), box.w, box.h)
    slot.style.width = `${WIDE * dockU}px`; slot.style.height = `${DEEP * dockU}px`
  }
  const poses = () => {
    const s = rel(slot), g = rel(stand), up = { yaw: YAW, pitch: PITCH, z: BASE / 2 }, down = { yaw: 0, pitch: Math.PI / 2, z: 0 }, hero: Pose = { ...up, u: heroU, x: box.x + box.w / 2, y: box.y + box.h / 2 + (W < 900 ? heroU * 0.6 : 0) }
    const flatU = Math.min(box.w / WIDE, (box.h * 0.9) / DEEP)
    return { hero, flat: { ...down, u: flatU, x: W / 2, y: hero.y } as Pose, lie: { ...down, u: Math.max(6, Math.min(flatU, (gap[1] - gap[0]) / DEEP)), x: W / 2, y: (gap[0] + gap[1]) / 2 } as Pose, dock: { ...down, u: dockU, x: s.x + s.w / 2, y: s.y + s.h / 2 } as Pose, foot: { ...up, u: fit(BASE + 0.4, g.w, g.h - 16), x: g.x + g.w / 2, y: g.y + g.h / 2 } as Pose, room: g.w }
  }
  const blend = (a: Pose, b: Pose, t: number, grow = false, tx = t): Pose => ({ yaw: lerp(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), x: lerp(a.x, b.x, tx), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), u: grow ? a.u * Math.pow(b.u / a.u, tx) : lerp(a.u, b.u, t) })
  const clipBelowHead = () => { ctx.beginPath(); ctx.rect(0, head, W, H - head) }

  const draw = () => {
    if (!W || !H) return
    const P = poses(), t = clock; let pose: Pose, solid = 0, lines = 1, hatchA = 1, line = clamp(heroU / 28, 0.8, 1.35), dims = 1
    if (still) {
      where = f > 0.5 ? 'foot' : scrollY > H * 0.5 ? 'dock' : 'hero'
      pose = where === 'foot' ? P.foot : where === 'dock' ? P.dock : { ...P.hero, y: P.hero.y - Math.max(0, scrollY - H * 0.4) }
      solid = where === 'dock' ? 1 : 0; lines = where === 'hero' ? 1 : 0; dims = where === 'dock' ? 0 : 1
    } else {
      pose = blend(P.flat, P.hero, ease(span(t, T.tip, T.tip + 1.3))); hatchA = span(t, T.tip + 0.7, T.tip + 1.5)
      if (p > 0) {
        const fold = ease(span(p, 0.04, 0.5)), fly = ease(span(p, 0.42, 1)); pose = blend(pose, P.lie, fold)
        // Its corners swing out while it turns: keep them between the header and the words.
        const half = ((WIDE / 2) * Math.sin(pose.yaw) + (DEEP / 2) * Math.cos(pose.yaw)) * Math.sin(pose.pitch), cz = Math.cos(pose.pitch), under = half + pose.z * cz, over = half + (BASE - pose.z) * cz
        const top = head + 8, end = lerp(floor, Math.min(floor, Math.max(rel(lede).y - 12, top + 60)), fold)
        pose.u = Math.min(pose.u, Math.max(dockU, (end - top) / (under + over))); pose.y = clamp(pose.y, top + over * pose.u, Math.max(top + over * pose.u, end - under * pose.u))
        pose = blend(pose, P.dock, fly, true, 1 - Math.pow(1 - fly, 2.2))
        hatchA *= 1 - span(fold, 0.5, 0.95); solid = span(fly, 0.55, 0.95); lines = 1 - span(p, 0.02, 0.3); dims = 1 - span(p, 0, 0.12); line = lerp(line, 0.5, fly)
      }
      if (f > 0) {
        const down = ease(span(f, 0, 0.8)), up = ease(span(f, 0.3, 1)), at = blend(P.dock, P.foot, down, true, Math.pow(down, 1.8)), an = blend(P.dock, P.foot, up)
        pose = { ...at, yaw: an.yaw, pitch: an.pitch, z: an.z }; pose.u = Math.min(pose.u, P.room / (WIDE * Math.cos(pose.yaw) + DEEP * Math.sin(pose.yaw)))
        solid = 1 - span(f, 0.05, 0.45); hatchA = span(up, 0.5, 1); line = lerp(0.5, clamp(P.foot.u / 28, 0.8, 1.3), down); dims = span(f, 0.92, 1); lines = 0
      }
      where = f > 0.97 ? 'foot' : p < 0.04 && t >= T.ready ? 'hero' : ''
    }
    cam = camera(pose); const c = cam
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.clearRect(0, 0, W, H); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.save()
    if (where === 'foot' && pose.y - 8 * pose.u < H) { clipBelowHead(); ctx.clip() }
    if (lines > 0.01) {
      const g = easeOut(span(t, 0, 0.9)), far = (W + H) / pose.u; ctx.save(); clipBelowHead(); for (const k of keep) ctx.rect(k.x - 10, k.y - 6 - scrollY, k.w + 20, k.h + 12); ctx.clip('evenodd')
      ctx.beginPath(); ctx.setLineDash([5, 6]); ctx.strokeStyle = css(colors.dim); ctx.globalAlpha = 0.5 * lines; ctx.lineWidth = 1
      const ray = (x: number, y: number, dx: number, dy: number) => { const a = c.at(x, y, 0), b = c.at(x + dx * far * g, y + dy * far * g, 0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]) }
      for (const y of [0, DEEP]) { ray(0, y, -1, 0); ray(WIDE, y, 1, 0) } for (const x of [0, WIDE]) { ray(x, 0, 0, -1); ray(x, DEEP, 0, 1) }
      ctx.stroke(); ctx.restore()
    }
    const now = performance.now(), step = Math.max(0.12, 4.2 / (f > 0 ? P.foot.u : heroU)), highs: number[] = []
    for (const { l, i } of LETTERS.map((l, i) => ({ l, i })).sort((a, b) => c.depth(a.l) - c.depth(b.l) || b.l.x - a.l.x)) {
      const v = live[i]!, traced = span(t, T.trace + i * 0.05, T.trace + 0.6 + i * 0.05)
      if (traced < 1) {
        ctx.beginPath()
        for (const loop of l.loops) {
          const ends = loop.map((a, k) => ({ a, b: loop[(k + 1) % loop.length]! })), long = ends.map(({ a, b }) => Math.hypot(b[0] - a[0], b[1] - a[1])); let left = long.reduce((s, x) => s + x, 0) * ease(traced)
          ends.forEach(({ a, b }, k) => { if (left <= 0) return; const m = Math.min(1, left / long[k]!), s = c.at(l.x + a[0], l.y + a[1], 0), e = c.at(l.x + lerp(a[0], b[0], m), l.y + lerp(a[1], b[1], m), 0); ctx.moveTo(s[0], s[1]); ctx.lineTo(e[0], e[1]); left -= long[k]! })
        }
        ctx.strokeStyle = css(colors.ink); ctx.lineWidth = line; ctx.stroke(); continue
      }
      let h = v.h + v.lift * 0.3; for (const g of pings) h -= ripple((now - g.t) / 1000, Math.abs(g.i - i)) * 0.6
      highs[i] = h = Math.max(0.05, h); drawLetter(ctx, l, h, v.hot, c, colors, { solid, hatchA, step, line })
    }
    // The measuring line: from the level of the others up to the block that is out.
    LETTERS.forEach((l, i) => {
      const a = live[i]!.dim * dims, h = highs[i], b = blockOf(i); if (a < 0.01 || h === undefined) return
      const back = i < FRONT, edge = l.loops[0]!.filter((k) => k[1] === (back ? 0 : 5)).map((k) => k[0]), x = l.x + (back ? Math.min(...edge) : Math.max(...edge)), y0 = back ? l.y : l.y + 5, s = back ? -1 : 1, reach = back ? 2.4 : 6, A = c.at(x, y0 + s * reach, BASE), B = c.at(x, y0 + s * reach, h)
      ctx.globalAlpha = a; ctx.strokeStyle = css(colors.hot); ctx.lineWidth = 1.25; ctx.beginPath()
      for (const z of [BASE, h]) { const m = c.at(x, y0 + s * (z === h ? 0.25 : back ? 0.25 : reach - 1), z), e = c.at(x, y0 + s * (reach + 0.35), z); ctx.moveTo(m[0], m[1]); ctx.lineTo(e[0], e[1]) }
      ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); for (const e of [A, B]) { ctx.moveTo(e[0] - 4, e[1] + 4); ctx.lineTo(e[0] + 4, e[1] - 4) } ctx.stroke()
      const texts = b ? [b.amount, b.label] : ['Not even'], small = W < 700, under = small && !back; // no paper beside the line on a phone, so the words go under it
      ctx.textBaseline = 'middle'; ctx.textAlign = back ? 'right' : 'left'
      const answer = rel(lede), mid = Math.min((A[1] + B[1]) / 2, where === 'hero' && !back && A[0] + 180 > answer.x ? answer.y - 40 : Infinity) // a long answer pushes the words up
      texts.forEach((text, k) => {
        ctx.font = `500 ${k ? (small ? 12 : 14) : small ? 14 : 18}px "Spline Sans Variable", sans-serif`; const wide = ctx.measureText(text).width, tx = back ? Math.max(wide + 10, A[0] - 12) : under ? Math.min(W - 12 - wide, A[0] - wide / 2) : Math.min(W - 10 - wide, A[0] + 12), ty = under ? A[1] + 18 + k * 18 : mid + (texts.length > 1 ? (k ? 11 : -9) : 0)
        ctx.fillStyle = css(colors.paper); ctx.fillRect(back ? tx - wide - 4 : tx - 4, ty - 10, wide + 8, 20); ctx.fillStyle = css(colors.hot); ctx.fillText(text, tx, ty)
      }); ctx.globalAlpha = 1
    })
    ctx.restore(); name.style.opacity = String(still ? (where === 'dock' ? 0 : 1) : clamp(1 - span(p, 0.5, 0.75) + span(f, 0.3, 0.7)))
  }

  const tick = (now: number) => {
    raf = 0; const dt = clamp((now - last) / 1000, 0, 0.05); last = now; let moving = false
    const go = (v: number, to: number, tau: number, eps = 0.001) => { if (Math.abs(to - v) < eps || still) return to; moving = true; return v + (to - v) * (1 - Math.exp(-dt / tau)) }
    if (clock < T.end) { clock = Math.min(T.end, clock + dt * (scrollY > 8 ? 4 : 1)); moving = true }
    if (!ready && clock >= T.ready) { ready = true; onReady() }
    p = go(p, clamp(scrollY / (H * 0.92)), 0.13); f = go(f, clamp((0.3 * H - rel(foot).y) / (0.2 * H)), 0.15)
    const first = shape.kind === 'raised' ? TURNS[0] : -1, shown = drag ? drag.i : hover >= 0 && blockOf(hover) ? hover : first
    live.forEach((v, i) => {
      if (clock < T.end && v.to === BASE) v.h = BASE * ease(span(clock, T.tip + 0.2 + i * 0.04, T.tip + 1.3 + i * 0.04)); else v.h = go(v.h, v.to, drag?.i === i ? 0.05 : 0.16)
      v.hot = go(v.hot, clock < T.tip ? 0 : v.hotTo, 0.14); v.lift = go(v.lift, where && hover === i && !drag ? 1 : 0, 0.13); v.dim = go(v.dim, shown === i ? 1 : 0, 0.12, 0.01)
    })
    if (busy && !still && now - beat > 210) { beat = now; pings = [...pings, { i: turn++ % LETTERS.length, t: now }] }
    pings = pings.filter((g) => now - g.t < 1600); if (pings.length || busy) moving = true
    draw(); if (moving) wake()
  }
  const wake = () => { if (raf) return; if (performance.now() - last > 60) last = performance.now(); raf = requestAnimationFrame(tick) }

  const pick = (x: number, y: number): number => {
    const c = cam; if (!c || !where) return -1
    const inside = (pts: readonly Pt[]) => { let r = false; pts.forEach((a, i) => { const b = pts[(i + pts.length - 1) % pts.length]!; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) r = !r }); return r }
    for (const { l, i } of LETTERS.map((l, i) => ({ l, i })).sort((a, b) => c.depth(b.l) - c.depth(a.l) || a.l.x - b.l.x)) {
      const h = live[i]!.h
      if (inside(l.loops[0]!.map((k) => c.at(l.x + k[0], l.y + k[1], h))) || walls(l, c.ca, c.sa).some((w) => inside([c.at(w.a[0], w.a[1], 0), c.at(w.b[0], w.b[1], 0), c.at(w.b[0], w.b[1], h), c.at(w.a[0], w.a[1], h)]))) return i
    }
    return -1
  }
  const over = (e: PointerEvent): number => { const t = e.target; return t instanceof Element && t.closest('.stage, .stand') && !t.closest('a, button, .lede') ? pick(e.clientX, e.clientY) : -1 }
  /** Where each block belongs for what is being shown. A pulled block goes back there when it is let go. */
  const settle = () => live.forEach((v, i) => {
    const b = blockOf(i)
    v.to = shape.kind === 'stopped' ? FLAT : b ? lerp(BASE + 0.7, TOP, b.size) : BASE; v.hotTo = shape.kind === 'level' ? (i >= FRONT ? 1 : 0) : b ? 1 : 0
  })
  const move = (e: PointerEvent) => {
    if (drag) { if (e.pointerId !== drag.id || !cam) return; const v = live[drag.i]!; v.to = clamp(v.to + (drag.y - e.clientY) / (cam.u * cam.cp), 0.4, TOP); v.hotTo = 1; drag = { ...drag, y: e.clientY }; return wake() }
    if (e.pointerType === 'touch') return
    const i = over(e); if (i !== hover) { hover = i; root.style.cursor = i >= 0 ? 'ns-resize' : ''; wake() }
  }
  const down = (e: PointerEvent) => { const i = e.button ? -1 : over(e); if (i < 0) return; pings = still ? [] : [...pings, { i, t: performance.now() }]; if (e.pointerType !== 'touch') { e.preventDefault(); drag = { i, y: e.clientY, id: e.pointerId } } wake() }
  const up = (e: PointerEvent) => { if (!drag || e.pointerId !== drag.id) return; drag = null; settle(); wake() }

  const ends = new AbortController(), on = { signal: ends.signal, passive: true } as const, ro = new ResizeObserver(() => { measure(); draw(); wake() })
  recolor(); measure(); for (const e of [canvas, lede, title, hint, stand]) ro.observe(e)
  addEventListener('scroll', wake, on); addEventListener('pointermove', move, on); addEventListener('pointerdown', down, { signal: ends.signal }); addEventListener('pointerup', up, on); addEventListener('pointercancel', up, on)
  void document.fonts.ready.then(() => { if (!ends.signal.aborted) { measure(); wake() } }); wake()
  return {
    show: (s) => { shape = s; settle(); wake() }, working: (v) => { busy = v; wake() }, recolor: () => { recolor(); draw() },
    stop: () => { ends.abort(); ro.disconnect(); cancelAnimationFrame(raf) },
  }
}
