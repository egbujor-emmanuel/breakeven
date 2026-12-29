// Runs inside every filmed page before its own scripts. Time only moves when the recorder says so,
// the page's audio player is replaced by one that notes what was played and when, and a pointer is drawn.
(() => {
  if (window.__film) return;
  const realFrame = window.requestAnimationFrame.bind(window);
  const born = Date.now(), D = Date;
  let time = 0, nextId = 1, waiting = new Map(), stopAt = null;
  const timers = new Map(), moved = new Set(), log = [], blobs = new Map();
  performance.now = () => time;
  const date = () => Math.round(born + time);
  window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(date()); } static now() { return date(); } };
  let seed = 7;
  Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  window.requestAnimationFrame = run => { const id = nextId++; waiting.set(id, run); return id; };
  window.cancelAnimationFrame = id => waiting.delete(id);
  const timer = every => (run, wait = 0, ...rest) => {
    const id = nextId++;
    timers.set(id, { due: time + Math.max(+wait || 0, every ? 4 : 0), every: every ? Math.max(+wait || 0, 4) : 0, run: () => typeof run === 'function' && run(...rest) });
    return id;
  };
  window.setTimeout = timer(false); window.setInterval = timer(true);
  window.clearTimeout = window.clearInterval = id => { timers.delete(id); };
  AbortSignal.timeout = () => new AbortController().signal; // filmed seconds are slower than real ones
  const make = URL.createObjectURL.bind(URL);
  URL.createObjectURL = b => { const u = make(b); blobs.set(u, b); return u; };
  window.Audio = class {
    #from = null; #src = ''; volume = 1; muted = false; duration = NaN; #entry = null;
    set src(u) { this.pause(); this.#src = u; } get src() { return this.#src; }
    play() { this.#from = time; const b = blobs.get(this.#src); if (b && b.size > 4000) { this.#entry = { kind: 'voice', at: time, until: null }; log.push(this.#entry); const e = this.#entry; e.data = b.arrayBuffer().then(a => { let s = ''; const v = new Uint8Array(a); for (let i = 0; i < v.length; i += 8192) s += String.fromCharCode(...v.subarray(i, i + 8192)); return btoa(s); }); } return Promise.resolve(); }
    pause() { if (this.#entry && this.#entry.until === null) this.#entry.until = time; this.#entry = null; this.#from = null; }
    get paused() { return this.#from === null; }
    get currentTime() { return this.#from === null ? 0 : (time - this.#from) / 1000; } set currentTime(_) {}
    addEventListener() {} removeEventListener() {} load() {}
  };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  window.AudioContext = window.webkitAudioContext = class {
    state = 'running'; destination = {}; sampleRate = 48000;
    get currentTime() { return time / 1000; }
    resume() { return Promise.resolve(); }
    createGain() { return { gain: param(), connect: x => x }; }
    createOscillator() { const o = { type: '', frequency: param(), connect: x => x, start: t => log.push({ kind: 'note', at: t * 1000, f: o.frequency.value }), stop() {} }; return o; }
  };
  let pointer;
  const draw = ({ x, y, press }) => {
    if (!pointer?.isConnected) {
      pointer = document.createElement('div');
      pointer.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:0;height:0';
      const ring = document.createElement('i'); pointer.append(ring);
      ring.style.cssText = 'position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;box-sizing:border-box;border:5px solid #1f43ff;box-shadow:0 0 0 2px #fff,inset 0 0 0 2px #fff;opacity:0';
      const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
      for (const [k, v] of Object.entries({ width: 34, height: 42, viewBox: '0 0 17 21' })) svg.setAttribute(k, v);
      for (const [k, v] of Object.entries({ d: 'M1 1v16l4.2-4 2.7 6.4 2.9-1.2L8.1 12H14z', fill: '#14161c', stroke: '#fff', 'stroke-width': 1.5, 'stroke-linejoin': 'round' })) path.setAttribute(k, v);
      svg.style.cssText = 'position:absolute;left:-2px;top:-2px'; svg.append(path); pointer.append(svg);
      document.documentElement.append(pointer);
    }
    pointer.style.transform = `translate(${x}px,${y}px)`;
    pointer.firstChild.style.opacity = press > 0 && press < 1 ? String(1 - press) : '0';
    pointer.firstChild.style.transform = `scale(${0.35 + press})`;
  };
  const PAD = '#ffffff', FONT = "'Spline Sans Variable', Spline, sans-serif", parts = {};
  const part = (id, css) => { let e = parts[id]; if (!e?.isConnected) { e = parts[id] = document.createElement('div'); e.style.cssText = 'position:fixed;z-index:2147483600;pointer-events:none;margin:0;color:#14161c;white-space:nowrap;font-family:' + FONT + ';font-weight:500;line-height:1.15;letter-spacing:-.015em;' + css; document.documentElement.append(e); } return e; };
  const write = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  window.__film = {
    /** `bands`: keeps the page out of the two strips where the words stand. */
    words({ chapter = '', step = null, caption = '', bands = false }) {
      if (bands) { part('top', `left:0;right:0;top:0;height:5.2vw;background:${PAD};border-bottom:1px solid #d5d9e2;z-index:2147483590;`); part('foot', `left:0;right:0;bottom:0;height:4.7vw;background:${PAD};border-top:1px solid #d5d9e2;z-index:2147483590;`); }
      write(part('chapter', 'left:6.56vw;top:2vw;font-size:1.72vw;'), chapter); write(part('caption', 'left:50%;bottom:1.5vw;transform:translateX(-50%);font-size:1.95vw;'), caption);
      const s = part('step', 'left:50%;top:1.45vw;transform:translateX(-50%);display:flex;align-items:center;gap:.8vw;font-size:2.15vw;'), want = step ? step.join(' ') : ''; if (s.dataset.now === want) return; s.dataset.now = want; s.replaceChildren(); if (!step) return;
      const disc = document.createElement('b'), name = document.createElement('span'); disc.textContent = step[0]; name.textContent = step[1]; disc.style.cssText = 'display:grid;place-items:center;width:1.42em;height:1.42em;background:#1f43ff;color:#fff;font-weight:500;line-height:1'; s.append(disc, name);
    },
    log, now: () => time,
    step(ms, cursor) {
      const end = time + ms;
      for (;;) { // timers fire in order, each at its own moment
        let next = null;
        for (const [id, t] of timers) if (t.due <= end && (!next || t.due < next[1].due)) next = [id, t];
        if (!next) break;
        time = Math.max(time, next[1].due);
        if (next[1].every) next[1].due += next[1].every; else timers.delete(next[0]);
        try { next[1].run(); } catch (e) { console.error(e); }
      }
      time = end;
      for (const a of document.getAnimations()) {
        if (!moved.has(a) && a.playState === 'running') { a.pause(); moved.add(a); }
        if (!moved.has(a)) continue;
        const stop = a.effect?.getComputedTiming().endTime ?? 0, at = Number(a.currentTime ?? 0) + ms;
        if (at >= stop) { moved.delete(a); a.finish(); } else a.currentTime = at;
      }
      const now = waiting; waiting = new Map();
      for (const run of now.values()) try { run(time); } catch (e) { console.error(e); }
      if (cursor) draw(cursor); else if (pointer) pointer.style.transform = 'translate(-200px,-200px)';
      return new Promise(done => realFrame(() => realFrame(() => done())));
    },
  };
})();
