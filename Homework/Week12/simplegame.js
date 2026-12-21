/*
 * Overprint: drawing, sound, controls and menus.
 * The rules live in overprint-core.js, the sprites in overprint-art.js.
 */
(function () {
  "use strict";

  const { RULES, Run, Bot, makeRandom, dist, polygonArea } = Overprint;
  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;
  const MARGIN = 30; // paper around the printed area
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const embedded = window.top !== window; // embeds block downloads

  // ---------------------------------------------------------------- saved data

  const STORE = "overprint-v1";
  const saved = { best: 0, bestLayers: 0, finished: 0, bestLoop: 0, daily: {}, ink: "poster", muted: false, seen: {} };
  try { Object.assign(saved, JSON.parse(localStorage.getItem(STORE)) || {}); } catch (e) { /* private window */ }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch (e) { /* private window */ }
  }

  // ------------------------------------------------------------------ ink sets

  const INKS = [
    { id: "poster", name: "Poster", bed: "#f5bd1f", onBed: "#17161c", paper: "#faf8f4", ink: "#17161c", player: "#1f4fd8", echo: "#e8412f", gate: "#f5bd1f", loop: "#6a3fb5" },
    { id: "night", name: "Night shift", dark: true, bed: "#2b2745", onBed: "#f4efff", paper: "#14121f", ink: "#f4efff", player: "#62c8ff", echo: "#ff5c49", gate: "#ffd23f", loop: "#9b7bff" },
    { id: "riso", name: "Riso", bed: "#ff6fb5", onBed: "#1d1a3a", paper: "#ffffff", ink: "#1d1a3a", player: "#00838a", echo: "#f0368f", gate: "#ffe800", loop: "#3d5588", need: "Print 10 layers in one run", test: (s) => s.bestLayers >= 10 },
    { id: "blueprint", name: "Blueprint", dark: true, bed: "#0d2f80", onBed: "#ffffff", paper: "#1a48b0", ink: "#ffffff", player: "#ffffff", echo: "#ffa552", gate: "#8fe3ff", loop: "#ff7fa8", eye: "#1a48b0", need: "Cut 3 echoes with one loop", test: (s) => s.bestLoop >= 3 },
    { id: "news", name: "Newsprint", bed: "#d3202a", onBed: "#ffffff", paper: "#e9e7e2", ink: "#141414", player: "#141414", echo: "#d3202a", gate: "#ffffff", loop: "#77736c", need: "Finish a 20-layer print", test: (s) => s.finished > 0 },
  ];
  const unlocked = (ink) => !ink.test || ink.test(saved);
  let ink = INKS.find((i) => i.id === saved.ink && unlocked(i)) || INKS[0];

  function applyInk(next) {
    ink = next;
    saved.ink = ink.id;
    save();
    const style = document.documentElement.style;
    style.setProperty("--bed", ink.bed);
    style.setProperty("--on-bed", ink.onBed);
    // Menus sit on solid ink; on dark paper that would be glaring, so swap.
    style.setProperty("--ink", ink.dark ? "#08070e" : ink.ink);
    style.setProperty("--paper", ink.dark ? "#ffffff" : ink.paper);
    loadSprites();
    showLives();
    redrawArt();
  }

  // ------------------------------------------------------------------ sprites

  let sprites = {}, shown = "";

  // Each SVG is rasterised once per ink set, large enough for any screen.
  function loadSprites() {
    const set = {};
    for (const name of OverprintArt.names) {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = c.height = 192;
        c.getContext("2d").drawImage(img, 0, 0, 192, 192);
        set[name] = c;
      };
      img.src = "data:image/svg+xml," + encodeURIComponent(OverprintArt.svg(name, ink, 192));
    }
    sprites = set;
  }

  // Draws a sprite with its body centred on x, y.
  function sprite(name, x, y, size, { flip = false, tilt = 0, stretch = 1 } = {}) {
    if (!sprites[name]) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale((flip ? -1 : 1) / stretch, stretch);
    ctx.drawImage(sprites[name], -size / 2, -size * 0.56, size, size);
    ctx.restore();
  }

  function showLives() {
    $("lives").innerHTML = OverprintArt.svg("player0", { ...ink, ink: ink.onBed }, 28).repeat(RULES.maxLives);
    shown = "";
  }

  // -------------------------------------------------------------------- sound
  // The echoes are the band. On each beat a few of them play a note chosen by
  // where they are: height sets pitch, left and right set the stereo position.

  const SCALE = [0, 3, 5, 7, 10];
  const sound = {
    ctx: null, step: 0, next: 0,

    start() {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.out = this.ctx.createGain();
        this.out.gain.value = saved.muted ? 0 : 0.5;
        const squash = this.ctx.createDynamicsCompressor();
        this.out.connect(squash).connect(this.ctx.destination);
        this.echo = this.ctx.createDelay(1);
        this.echo.delayTime.value = 0.33;
        const feedback = this.ctx.createGain();
        feedback.gain.value = 0.3;
        this.echo.connect(feedback).connect(this.echo);
        this.echo.connect(this.out);
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      this.next = 0;
    },

    mute(on) {
      saved.muted = on;
      save();
      if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 0.5, this.ctx.currentTime, 0.02);
    },

    note(semitone, { at = this.ctx.currentTime, length = 0.35, volume = 0.12, type = "triangle", pan = 0, wet = true, slide = 0 } = {}) {
      const osc = this.ctx.createOscillator(), amp = this.ctx.createGain();
      osc.type = type;
      const hz = 110 * Math.pow(2, semitone / 12);
      osc.frequency.setValueAtTime(hz, at);
      if (slide) osc.frequency.exponentialRampToValueAtTime(hz * Math.pow(2, slide / 12), at + length);
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(volume, at + 0.008);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
      let end = osc.connect(amp);
      if (this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
        end = end.connect(p);
      }
      end.connect(this.out);
      if (wet) end.connect(this.echo);
      osc.start(at);
      osc.stop(at + length + 0.02);
    },

    pitch(y, h) {
      const n = Math.round((1 - y / h) * 14);
      return 12 + Math.floor(n / 5) * 12 + SCALE[n % 5];
    },

    beat(run) {
      if (!this.ctx || saved.muted) return;
      const now = this.ctx.currentTime, gap = 60 / (92 + Math.min(run.layers, 30) * 1.6) / 2;
      if (this.next < now) this.next = now + 0.03;
      while (this.next < now + 0.08) {
        const s = this.step++, at = this.next;
        this.next += gap;
        if (s % 8 === 0) this.note([0, 0, -4, 3][Math.floor(s / 16) % 4], { at, length: 0.8, volume: 0.2, type: "sine", wet: false });
        const voices = run.echoes.filter((e, i) => (s + i * 3) % 8 === 0 || (s + i * 5) % 16 === 6).slice(0, 4);
        for (const e of voices) this.note(this.pitch(e.y, run.h), { at, volume: e.hollow ? 0.025 : 0.07, pan: (e.x / run.w) * 2 - 1, type: e.bold ? "square" : "triangle", length: e.bold ? 0.2 : 0.4 });
      }
    },

    play(name, n = 0) {
      if (!this.ctx || saved.muted) return;
      const t = this.ctx.currentTime;
      const chord = (list, options, gap = 0.05) => list.forEach((s, i) => this.note(s, { at: t + i * gap, ...options }));
      if (name === "layer") chord([24, 31, 36], { volume: 0.13 });
      if (name === "drop") chord([39, 43], { volume: 0.07, length: 0.15 });
      if (name === "graze") this.note(48, { volume: 0.035, length: 0.08, type: "square" });
      if (name === "slip") this.note(12, { volume: 0.12, length: 0.45, slide: 24, type: "sine" });
      if (name === "empty") this.note(4, { volume: 0.09, length: 0.1, type: "square", wet: false });
      if (name === "loop") chord([24, 27, 31, 34, 36, 39, 43].slice(0, 2 + n * 2), { volume: 0.14, length: 0.6 }, 0.045);
      if (name === "hit") { this.note(8, { volume: 0.32, length: 0.4, slide: -20, type: "sawtooth", wet: false }); this.note(9, { volume: 0.16, length: 0.3, slide: -12, type: "square" }); }
      if (name === "over") chord([24, 19, 15, 12], { volume: 0.15, length: 0.7 }, 0.14);
      if (name === "finished") chord([12, 19, 24, 27, 31, 36, 39, 43, 48], { volume: 0.14, length: 1.2 }, 0.08);
    },
  };

  // ---------------------------------------------------------------- the print
  // The same marks are used live, faintly, and at full strength for the poster.

  function trace(c, points, close) {
    c.beginPath();
    points.forEach((p, i) => {
      const q = points[i - 1];
      if (!q || dist(p.x, p.y, q.x, q.y) > 60) c.moveTo(p.x, p.y);
      else c.lineTo(p.x, p.y);
    });
    if (close) c.closePath();
  }

  const blend = () => (ink.dark ? "screen" : "multiply");

  function printField(c, path, n, strong) {
    // The area between the route you took and the straight line you didn't.
    c.save();
    c.globalCompositeOperation = strong ? "source-over" : blend();
    c.fillStyle = [ink.echo, ink.player, ink.gate][n % 3];
    c.globalAlpha = strong ? 1 : 0.07;
    let part = [];
    const flush = () => { if (part.length > 2) { trace(c, part, true); c.fill(); } part = []; };
    path.forEach((p, i) => {
      if (i && dist(p.x, p.y, path[i - 1].x, path[i - 1].y) > 60) flush();
      part.push(p);
    });
    flush();
    c.restore();
  }

  function printLine(c, path, n, strong) {
    if (path.length < 2) return;
    c.save();
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = strong ? ink.ink : ink.echo;
    c.globalAlpha = strong ? 1 : 0.16;
    c.lineWidth = strong ? [1.5, 1.5, 4, 1.5, 9][n % 5] : 2;
    trace(c, path);
    c.stroke();
    c.restore();
  }

  function printLoop(c, loop, strong) {
    const xs = loop.shape.map((p) => p.x), ys = loop.shape.map((p) => p.y);
    c.save();
    c.globalCompositeOperation = strong ? "source-over" : blend();
    trace(c, loop.shape, true);
    c.fillStyle = c.strokeStyle = ink.loop;
    c.globalAlpha = strong ? (loop.count ? 1 : 0) : loop.count ? 0.2 : 0.06;
    c.fill();
    c.clip();
    if (strong) c.fillStyle = loop.count ? ink.paper : ink.loop;
    c.globalAlpha = strong ? 1 : 0.16;
    const gap = 9, x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    c.beginPath();
    for (let y = Math.floor(y0 / gap) * gap, row = 0; y < y1; y += gap, row++) {
      for (let x = Math.floor(x0 / gap) * gap + (row % 2) * (gap / 2); x < x1; x += gap) {
        const r = 0.6 + 3 * Math.max(0, (y - y0) / (y1 - y0 || 1)); // the first row can sit above the shape
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, TAU);
      }
    }
    c.fill();
    c.restore();
  }

  function printSplat(c, splat, strong) {
    const random = makeRandom(splat.seed);
    c.save();
    c.fillStyle = ink.echo;
    c.globalAlpha = strong ? 1 : 0.22;
    c.beginPath();
    for (let i = 0; i < 26; i++) {
      const a = random() * TAU, d = i ? 14 + Math.pow(random(), 2) * 80 : 0, r = i ? 1.5 + random() * 8 * (1 - d / 110) : 22;
      const x = splat.x + Math.cos(a) * d, y = splat.y + Math.sin(a) * d;
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, TAU);
    }
    c.fill();
    c.restore();
  }

  function printGate(c, gate, n, strong) {
    const s = RULES.gateHalf;
    c.save();
    c.globalAlpha = strong ? 1 : 0.35;
    c.fillStyle = ink.gate;
    c.strokeStyle = ink.ink;
    if (strong) c.fillRect(gate.x - s, gate.y - s, s * 2, s * 2);
    c.lineWidth = strong ? 3 : 1.5;
    c.strokeRect(gate.x - s, gate.y - s, s * 2, s * 2);
    if (strong) {
      c.fillStyle = ink.ink;
      c.font = '20px "Dela Gothic One", Archivo, sans-serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(n + 1, gate.x, gate.y + 1);
    }
    c.restore();
  }

  function printAll(c, log, strong) {
    // On the poster, big shapes go down first so the small ones stay visible.
    const fields = log.paths.map((path, n) => ({ path, n }));
    if (strong) fields.sort((a, b) => polygonArea(b.path) - polygonArea(a.path));
    fields.forEach((f) => printField(c, f.path, f.n, strong));
    log.loops.forEach((l) => printLoop(c, l, strong));
    log.paths.forEach((p, i) => printLine(c, p, i, strong));
    log.splats.forEach((s) => printSplat(c, s, strong));
    log.gates.forEach((g, i) => printGate(c, g, i, strong));
  }

  function cropMarks(c, w, h) {
    c.strokeStyle = ink.ink;
    c.lineWidth = 1.5;
    c.beginPath();
    for (const x of [0, w]) for (const y of [0, h]) {
      const sx = x ? 1 : -1, sy = y ? 1 : -1;
      c.moveTo(x + sx * 7, y); c.lineTo(x + sx * 22, y);
      c.moveTo(x, y + sy * 7); c.lineTo(x, y + sy * 22);
    }
    c.stroke();
    [ink.player, ink.echo, ink.gate, ink.loop, ink.ink].forEach((colour, i) => {
      c.fillStyle = colour;
      c.fillRect(w / 2 - 45 + i * 18, h + 9, 18, 11);
    });
  }

  function makePoster(run, title) {
    const pad = 56, foot = 96, scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = (run.w + pad * 2) * scale;
    canvas.height = (run.h + pad * 2 + foot) * scale;
    const c = canvas.getContext("2d");
    c.scale(scale, scale);
    c.fillStyle = ink.paper;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.translate(pad, pad);
    c.save();
    c.beginPath();
    c.rect(0, 0, run.w, run.h);
    c.clip();
    printAll(c, run.log, true);
    c.restore();
    cropMarks(c, run.w, run.h);
    c.fillStyle = ink.ink;
    c.textBaseline = "alphabetic";
    c.font = '44px "Dela Gothic One", Archivo, sans-serif';
    c.fillText("Overprint", 0, run.h + 84);
    c.font = "500 17px Archivo, Arial, sans-serif";
    c.textAlign = "right";
    c.fillText(`${run.layers} ${run.layers === 1 ? "layer" : "layers"}, ${run.score.toLocaleString("en-US")} points`, run.w, run.h + 62);
    c.fillText(title, run.w, run.h + 85);
    return canvas;
  }

  // --------------------------------------------------------------------- view

  const canvas = $("sheet"), ctx = canvas.getContext("2d");
  const art = document.createElement("canvas"), artCtx = art.getContext("2d");
  let run, scale = 1, ratio = 1;
  let bits = [], words = [], shake = 0, slow = 0;

  function fit() {
    if (!run) return;
    const box = $("stage").getBoundingClientRect();
    const w = run.w + MARGIN * 2, h = run.h + MARGIN * 2;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    scale = Math.max(0.1, Math.min(box.width / w, box.height / h));
    canvas.style.width = w * scale + "px";
    canvas.style.height = h * scale + "px";
    canvas.width = art.width = Math.round(w * scale * ratio);
    canvas.height = art.height = Math.round(h * scale * ratio);
    redrawArt();
  }

  function toSheet(c) {
    const k = scale * ratio;
    c.setTransform(k, 0, 0, k, MARGIN * k, MARGIN * k);
  }

  // Everything already printed is baked into one image and only added to.
  function redrawArt() {
    if (!run) return;
    toSheet(artCtx);
    artCtx.globalAlpha = 1;
    artCtx.fillStyle = ink.paper;
    artCtx.fillRect(-MARGIN, -MARGIN, run.w + MARGIN * 2, run.h + MARGIN * 2);
    const random = makeRandom(5);
    artCtx.fillStyle = ink.ink;
    artCtx.globalAlpha = 0.07;
    for (let i = 0; i < 500; i++) artCtx.fillRect(random() * (run.w + 60) - MARGIN, random() * (run.h + 60) - MARGIN, 1.4, 1.4);
    artCtx.globalAlpha = 0.25;
    artCtx.strokeStyle = ink.ink;
    artCtx.lineWidth = 1;
    artCtx.strokeRect(0, 0, run.w, run.h);
    artCtx.globalAlpha = 1;
    cropMarks(artCtx, run.w, run.h);
    artCtx.save();
    artCtx.beginPath();
    artCtx.rect(0, 0, run.w, run.h);
    artCtx.clip();
    printAll(artCtx, run.log, false);
    artCtx.restore();
  }

  function burst(x, y, colour, count, speed) {
    if (calm.matches) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random());
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + Math.random() * 5, life: 1, colour });
    }
  }

  function say(text, x, y, size = 20) {
    words.push({ text, x: Math.min(run.w - 60, Math.max(60, x)), y: Math.max(40, y), size, life: 1 });
  }

  function handle(event) {
    const demo = state === "menu";
    const chime = (name, n) => { if (!demo) sound.play(name, n); };
    switch (event.type) {
      case "layer": {
        const n = run.log.paths.length - 1;
        printField(artCtx, run.log.paths[n], n, false);
        printLine(artCtx, run.log.paths[n], n, false);
        printGate(artCtx, event, n, false);
        burst(event.x, event.y, ink.gate, 16, 3);
        say(`+${event.points}`, event.x, event.y - 40);
        if (event.healed) say("Life back", event.x, event.y - 66, 18);
        chime("layer");
        break;
      }
      case "loop":
        printLoop(artCtx, run.log.loops[run.log.loops.length - 1], false);
        flashes.push({ shape: event.shape, life: 1, hit: event.cut.length + event.cracked > 0 });
        event.cut.forEach((e) => burst(e.x, e.y, ink.echo, 14, 4));
        if (event.cut.length) {
          say(event.cut.length > 1 ? `${event.cut.length} cut  +${event.points}` : `+${event.points}`, event.x, event.y, 20 + event.cut.length * 6);
          slow = 0.12 + event.cut.length * 0.04;
          if (!demo) learn("loop");
          chime("loop", Math.min(3, event.cut.length));
        } else if (event.cracked) { say("One more loop", event.x, event.y); chime("loop", 0); }
        break;
      case "drop": burst(event.x, event.y, ink.player, 7, 2); chime("drop"); break;
      case "graze": say("Close +10", event.x, event.y - 18, 14); chime("graze"); break;
      case "slip": if (!demo) learn("slip"); chime("slip"); break;
      case "empty": if (!demo) say("No slips left", event.x, event.y - 28, 16); chime("empty"); break;
      case "hit":
        printSplat(artCtx, run.log.splats[run.log.splats.length - 1], false);
        burst(event.x, event.y, ink.player, 22, 5);
        burst(event.x, event.y, ink.echo, 16, 4);
        if (!calm.matches && !demo) shake = 10;
        slow = 0.3;
        chime("hit");
        break;
      case "over": if (!demo) { chime("over"); endRun(false); } break;
      case "finished": if (!demo) { chime("finished"); endRun(true); } break;
    }
  }

  let flashes = [];

  // Pupils are drawn here rather than in the sprite so they can look around.
  function pupils(x, y, size, dx, dy, flip, colour) {
    const k = size / 64;
    ctx.fillStyle = colour;
    for (const at of [25, 39]) {
      ctx.beginPath();
      ctx.arc(x + ((flip ? 64 - at : at) - 32 + dx * 2.8) * k, y + (37 - 64 * 0.56 + dy * 2.8) * k, 3.4 * k, 0, TAU);
      ctx.fill();
    }
  }

  const mix = (a, b, f) => (Math.abs(b - a) > 100 ? b : a + (b - a) * f);

  function drawEcho(e, f) {
    const x = mix(e.px, e.x, f), y = mix(e.py, e.y, f);
    // A short tapered dash shows where it goes next, so nothing is a surprise.
    ctx.strokeStyle = ink.echo;
    ctx.lineCap = "round";
    let from = { x, y };
    for (let i = 1; i <= 5; i++) {
      const to = e.ahead(i * 6);
      if (dist(from.x, from.y, to.x, to.y) < 60) {
        ctx.globalAlpha = (e.solid ? 0.5 : 0.25) * (1 - i / 7);
        ctx.lineWidth = 7 - i;
        ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
      }
      from = to;
    }
    ctx.globalAlpha = 1;
    const look = e.ahead(5), d = dist(look.x, look.y, x, y) || 1;
    const dx = (look.x - x) / d, dy = (look.y - y) / d, flip = dx < 0;
    const size = e.radius * 4;
    if (e.hollow) return sprite("hollow", x, y, size, { flip });
    if (e.wet > 0) {
      ctx.globalAlpha = 0.25 + 0.5 * (1 - e.wet / RULES.wetTicks);
      sprite("echo0", x, y, size * (1 - (0.5 * e.wet) / RULES.wetTicks), { flip });
      ctx.globalAlpha = 1;
      return;
    }
    const pose = Math.floor(e.index / 7) % 2;
    sprite((e.bold ? (e.toughness === 1 ? "cracked" : "bold") : "echo") + pose, x, y, size, { flip });
    pupils(x, y, size, dx, dy, flip, "#17161c");
  }

  function drawPlayer(f, now) {
    const p = run.player, r = RULES.radius, size = 46;
    if (run.over) return;
    const x = mix(p.px, p.x, f), y = mix(p.py, p.y, f);
    const flip = p.dx < -0.05, speed = Math.hypot(p.vx, p.vy) / RULES.speed;
    const pose = speed > 0.2 ? Math.floor(now / 95) % 2 : 0;
    if (p.slip > 0) {
      // Slipping pulls the printed colours apart.
      const gap = 6 + 6 * Math.sin((p.slip / RULES.slipTicks) * Math.PI);
      ctx.globalAlpha = 0.45;
      sprite("echo" + pose, x - p.dy * gap - p.dx * 10, y + p.dx * gap - p.dy * 10, size, { flip });
      sprite("player" + pose, x + p.dy * gap - p.dx * 10, y - p.dx * gap - p.dy * 10, size, { flip });
      ctx.globalAlpha = 0.8;
      sprite("player" + pose, x, y, size, { flip, stretch: 0.88 });
      ctx.globalAlpha = 1;
      return;
    }
    if (p.safe > 9 && Math.floor(now / 90) % 2 && !calm.matches) ctx.globalAlpha = 0.35;
    const bounce = speed > 0.2 && !calm.matches ? 1 + Math.sin(now / 60) * 0.05 : 1;
    sprite("player" + pose, x, y, size, { flip, stretch: bounce });
    pupils(x, y, size, p.dx, p.dy, flip, ink.eye ? "#ffffff" : "#17161c");
    if (p.safe > 9) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = ink.player;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r + 9, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, p.safe / 110)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function draw(f, now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(art, 0, 0);
    toSheet(ctx);
    if (shake > 0.3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    // Routes the living echoes are walking.
    ctx.strokeStyle = ink.echo;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.3;
    ctx.setLineDash([2, 6]);
    for (const e of run.echoes) { trace(ctx, e.path); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // The gate: a window cut through the sheet, with a clock for the speed bonus.
    const g = run.gate, s = RULES.gateHalf + (calm.matches ? 0 : Math.sin(now / 220) * 2);
    if (sprites.gate) ctx.drawImage(sprites.gate, g.x - s * 1.14, g.y - s * 1.14, s * 2.28, s * 2.28);
    ctx.fillStyle = ink.ink;
    ctx.fillRect(g.x - s, g.y + s + 6, (s * 2 * run.speedBonus) / 100, 4);

    for (const d of run.drops) sprite("bottle", d.x, d.y, 30, { tilt: calm.matches ? 0 : Math.sin(now / 300 + d.x) * 0.12 });

    // The wet trail, thinning towards the end that is about to dry.
    ctx.strokeStyle = ink.player;
    ctx.lineCap = "round";
    const tail = run.tail;
    for (let i = 1; i < tail.length; i++) {
      const k = i / tail.length;
      ctx.lineWidth = 1 + k * 5.5;
      ctx.beginPath(); ctx.moveTo(tail[i - 1].x, tail[i - 1].y); ctx.lineTo(tail[i].x, tail[i].y); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const flash of flashes) {
      ctx.globalAlpha = flash.life * (flash.hit ? 0.9 : 0.3);
      ctx.fillStyle = ink.loop;
      trace(ctx, flash.shape, true);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const e of run.echoes) drawEcho(e, f);
    drawPlayer(f, now);

    for (const b of bits) {
      ctx.globalAlpha = Math.min(1, b.life * 2);
      ctx.fillStyle = b.colour;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * b.life, 0, TAU); ctx.fill();
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (const word of words) {
      ctx.globalAlpha = Math.min(1, word.life * 3);
      ctx.font = `${word.size}px "Dela Gothic One", Archivo, sans-serif`;
      ctx.lineWidth = 6;
      ctx.strokeStyle = ink.paper;
      ctx.strokeText(word.text, word.x, word.y);
      ctx.fillStyle = ink.ink;
      ctx.fillText(word.text, word.x, word.y);
    }
    ctx.globalAlpha = 1;

    if (stick && stick.touch) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.strokeStyle = ink.ink;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(stick.x0, stick.y0, 44, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(stick.x0 + stick.x * 44, stick.y0 + stick.y * 44, 16, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function animate(dt) {
    shake *= Math.pow(0.002, dt);
    for (const b of bits) { b.x += b.vx * dt * 60; b.y += b.vy * dt * 60; b.vx *= 0.95; b.vy *= 0.95; b.life -= dt * 1.8; }
    for (const w of words) { w.y -= dt * 34; w.life -= dt * 1.1; }
    for (const f of flashes) f.life -= dt * 2.6;
    bits = bits.filter((b) => b.life > 0);
    words = words.filter((w) => w.life > 0);
    flashes = flashes.filter((f) => f.life > 0);
  }

  // ----------------------------------------------------------------- controls

  const keys = new Set();
  let slipPressed = false, stick = null, slipTouch = null;

  function readInput() {
    const on = (...codes) => codes.some((c) => keys.has(c));
    let x = on("ArrowRight", "KeyD") - on("ArrowLeft", "KeyA");
    let y = on("ArrowDown", "KeyS") - on("ArrowUp", "KeyW");
    if (!x && !y && stick) {
      if (stick.touch) { x = stick.x; y = stick.y; }
      else {
        x = stick.wx - run.player.x;
        y = stick.wy - run.player.y;
        if (Math.hypot(x, y) < 6) x = y = 0;
      }
    }
    const slip = slipPressed;
    slipPressed = false;
    return { x, y, slip };
  }

  function clearInput() {
    keys.clear();
    slipPressed = false;
    stick = null;
    slipTouch = null;
  }

  const GAME_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyW", "KeyA", "KeyS", "KeyD", "KeyC"];

  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "KeyM" && !e.repeat) toggleMute();
    if (state === "play") {
      if (GAME_KEYS.includes(e.code)) {
        e.preventDefault();
        keys.add(e.code);
        if ((e.code === "Space" || e.code === "KeyC") && !e.repeat) slipPressed = true;
      }
      if (e.repeat) return;
      if (e.code === "KeyP" || e.code === "Escape") pause();
      if (e.code === "KeyR") begin(mode);
    } else if (!e.repeat) {
      if (state === "paused" && (e.code === "KeyP" || e.code === "Escape")) resume();
      if ((state === "paused" || state === "results") && e.code === "KeyR") begin(mode);
    }
  });
  addEventListener("keyup", (e) => keys.delete(e.code));

  function pointAt(e) {
    const box = canvas.getBoundingClientRect();
    return { cx: e.clientX - box.left, cy: e.clientY - box.top };
  }

  $("stage").addEventListener("pointerdown", (e) => {
    if (state !== "play" || e.target.closest("button, .card")) return;
    e.preventDefault();
    const { cx, cy } = pointAt(e);
    if (e.pointerType === "mouse") {
      if (e.button === 2) { slipPressed = true; return; }
      if (e.button !== 0) return;
      stick = { id: e.pointerId, wx: cx / scale - MARGIN, wy: cy / scale - MARGIN };
    } else {
      touchSeen = true;
      $("slip-button").hidden = false;
      if (stick) { slipPressed = true; slipTouch = e.pointerId; return; }
      stick = { id: e.pointerId, touch: true, x0: cx, y0: cy, x: 0, y: 0 };
    }
  });
  addEventListener("pointermove", (e) => {
    if (!stick || e.pointerId !== stick.id) return;
    const { cx, cy } = pointAt(e);
    if (!stick.touch) { stick.wx = cx / scale - MARGIN; stick.wy = cy / scale - MARGIN; return; }
    const dx = cx - stick.x0, dy = cy - stick.y0, d = Math.hypot(dx, dy);
    const push = d < 6 ? 0 : Math.min(1, d / 26);
    stick.x = d ? (dx / d) * push : 0;
    stick.y = d ? (dy / d) * push : 0;
    if (d > 44) { stick.x0 = cx - (dx / d) * 44; stick.y0 = cy - (dy / d) * 44; } // the stick follows your thumb
  });
  const release = (e) => { if (stick && e.pointerId === stick.id && (e.pointerType !== "mouse" || e.type === "pointercancel" || e.button === 0)) stick = null; };
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  $("stage").addEventListener("contextmenu", (e) => { if (state === "play") e.preventDefault(); });
  $("slip-button").addEventListener("pointerdown", (e) => { e.preventDefault(); if (state === "play") slipPressed = true; });

  // -------------------------------------------------------------------- hints
  // Each idea is taught once, when it first matters, without stopping the game.

  let touchSeen = matchMedia("(pointer: coarse)").matches;
  let hintHold = 0;

  function learn(what) {
    if (saved.seen[what]) return;
    saved.seen[what] = true;
    save();
    if (what === "slip") { setHint("Where you slip, your next echo turns hollow and can't hurt you."); hintHold = performance.now() + 5000; }
    if (what === "loop") { setHint("Cut several echoes with one loop and the points multiply."); hintHold = performance.now() + 5000; }
  }

  function setHint(text) { if ($("hint").textContent !== text) $("hint").textContent = text; }

  function updateHint(now) {
    if (state !== "play") return setHint("");
    if (now < hintHold) return;
    const n = run.layers;
    if (n === 0 && !saved.seen.moved) return setHint(touchSeen ? "Drag anywhere to move. Reach the square." : "Move with the arrow keys or WASD. Reach the square.");
    if (n === 1 && !saved.seen.echo) return setHint("That echo is you, walking your last route. Don't touch it.");
    if (n >= 2 && !saved.seen.moved) { saved.seen.moved = saved.seen.echo = true; save(); }
    if (n >= 2 && !saved.seen.loop) return setHint("Circle an echo and cross your own trail to cut it out.");
    if (n >= 2 && !saved.seen.slip) return setHint(touchSeen ? "Tap Slip to pass through echoes and the edges of the sheet." : "Press Space to slip through echoes and the edges of the sheet.");
    if (run.echoes.some((e) => e.bold && e.toughness === 2) && n === 5) return setHint("Every fifth echo is a big one. It takes two loops to cut.");
    setHint("");
  }

  // --------------------------------------------------------------------- HUD

  $("strip").innerHTML = Array.from({ length: RULES.goal }, (_, i) => `<i class="${i % 5 === 4 ? "bold" : ""}"></i>`).join("");
    $("slips").innerHTML = "<i></i>".repeat(RULES.maxSlips);

  function updateHud() {
    const slips = Math.round(run.slips * 100) / 100;
    const key = [run.layers, run.score, run.lives, slips].join();
    if (key === shown) return;
    shown = key;
    $("layer-text").textContent = run.layers < RULES.goal ? `Layer ${run.layers} of ${RULES.goal}` : `Layer ${run.layers}, print finished`;
    [...$("strip").children].forEach((el, i) => el.classList.toggle("on", i < run.layers));
    $("score").textContent = run.score.toLocaleString("en-US");
    [...$("lives").children].forEach((el, i) => el.style.opacity = i < run.lives ? 1 : 0.2);
    [...$("slips").children].forEach((el, i) => el.style.setProperty("--fill", Math.max(0, Math.min(1, slips - i)) * 100 + "%"));
    $("lives").setAttribute("aria-label", `${run.lives} of ${RULES.maxLives}`);
    $("slips").setAttribute("aria-label", `${Math.floor(slips)} of ${RULES.maxSlips}`);
  }

  // -------------------------------------------------------------- game states

  let state = "menu", mode = "free", bot = null, dailyKey = "", endTimer = 0, posterUrl = "";

  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function newRun(seed) {
    const box = $("stage").getBoundingClientRect();
    const tall = box.width < box.height * 0.9;
    run = new Run(tall ? { seed, w: 640, h: 900 } : { seed, w: 960, h: 640 });
    bits = []; words = []; flashes = [];
    shake = slow = 0;
    shown = "";
    fit();
  }

  function show(id) { for (const card of ["menu", "paused", "results"]) $(card).hidden = card !== id; }

  function setState(next) {
    state = next;
    document.body.classList.toggle("playing", state !== "menu");
    $("pause").disabled = state !== "play";
    $("slip-button").hidden = !(state === "play" && touchSeen);
    clearInput();
  }

  function begin(nextMode) {
    clearTimeout(endTimer);
    mode = nextMode;
    sound.start();
    setState("play");
    show(null);
    dailyKey = today();
    hintHold = 0;
    newRun(mode === "daily" ? Number(dailyKey.replace(/-/g, "")) : Math.floor(Math.random() * 2 ** 31));
    if (document.activeElement) document.activeElement.blur();
  }

  function pause() {
    if (state !== "play") return;
    setState("paused");
    show("paused");
    $("paused").querySelector("h2").focus();
  }

  function resume() {
    sound.start();
    setState("play");
    show(null);
    if (document.activeElement) document.activeElement.blur();
  }

  function openMenu() {
    clearTimeout(endTimer);
    setState("menu");
    show("menu");
    setHint("");
    startDemo();
    renderMenu();
  }

  // A bot plays behind the menu, starting partway in so the sheet has colour.
  function startDemo() {
    for (let tries = 0; tries < 5; tries++) {
      newRun(Math.floor(Math.random() * 1e6));
      bot = new Bot(1);
      for (let i = 0; i < 4000 && run.layers < 8 && !run.over; i++) run.step(bot.input(run));
      run.events.length = 0;
      if (!run.over) break;
    }
    redrawArt();
  }

  function endRun(finished) {
    const before = INKS.filter(unlocked);
    const record = run.score > saved.best;
    saved.best = Math.max(saved.best, run.score);
    saved.bestLayers = Math.max(saved.bestLayers, run.layers);
    saved.bestLoop = Math.max(saved.bestLoop, run.bestLoop);
    if (finished) saved.finished++;
    if (mode === "daily") {
      const old = saved.daily[dailyKey];
      if (!old || run.score > old.score) saved.daily = { [dailyKey]: { score: run.score, layers: run.layers } };
    }
    save();
    const fresh = INKS.filter((i) => unlocked(i) && !before.includes(i));
    setState("ending");
    endTimer = setTimeout(() => showResults(finished, record, fresh), finished ? 700 : 1100);
  }

  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  function showResults(finished, record, fresh) {
    setState("results");
    const title = mode === "daily" ? `Daily print, ${dailyKey}` : today();
    $("print").style.visibility = "hidden"; // never show the previous run's print
    $("print").onload = () => { $("print").style.visibility = ""; };
    makePoster(run, title).toBlob((blob) => {
      if (!blob) return;
      if (posterUrl) URL.revokeObjectURL(posterUrl);
      posterUrl = URL.createObjectURL(blob);
      $("print").src = posterUrl;
      $("save").href = posterUrl;
      $("save").download = `overprint-${today()}-${run.layers}-layers.png`;
    });
    const past = run.layers > RULES.goal;
    $("result-title").textContent = finished ? "Print finished" : past ? "Out of ink" : "Proof spoiled";
    const left = RULES.goal - run.layers;
    $("result-text").textContent =
      `${plural(run.layers, "layer")}, ${plural(run.cut, "echo").replace("echos", "echoes")} cut, ${run.score.toLocaleString("en-US")} points. ` +
      (record ? "That's your best score. " : `Your best is ${saved.best.toLocaleString("en-US")}. `) +
      (finished ? "All 20 layers are down." : left > 0 ? `${plural(left, "more layer")} would have finished it.` : "");
    $("unlock").hidden = !fresh.length;
    $("unlock").textContent = fresh.length ? `New ink: ${fresh.map((i) => i.name).join(", ")}` : "";
    $("continue").hidden = !finished;
    $("save").hidden = embedded;
    $("save-note").hidden = !embedded;
    $("copy").textContent = "Copy result";
    setHint("");
    show("results");
    $("result-title").focus();
  }

  function renderMenu() {
    // A little scene: you, about to make it, and what you left behind.
    const art = { ...ink, ink: ink.onBed };
    $("scene").innerHTML = ["bold0", "echo1", "echo0", "player1", "gate"].map((name) => OverprintArt.svg(name, art, 72)).join("");
    const look = ink.eye ? "#ffffff" : "#17161c";
    [...$("scene").children].slice(0, 4).forEach((el, i) => el.insertAdjacentHTML("beforeend",
      `<g fill="${i === 3 ? look : "#17161c"}"><circle cx="28" cy="37" r="3.4"/><circle cx="42" cy="37" r="3.4"/></g>`));
    const day = saved.daily[today()], lines = [];
    if (saved.best) lines.push(`Best: ${saved.best.toLocaleString("en-US")} points, ${plural(saved.bestLayers, "layer")}.`);
    lines.push(day ? `Today's daily: ${day.score.toLocaleString("en-US")} points.` : "The daily print has the same squares for everyone.");
    $("records").textContent = lines.join(" ");
    $("inks").innerHTML = INKS.map((i) => {
      const open = unlocked(i);
      return `<button type="button" data-ink="${i.id}" class="${open ? "" : "locked"}" aria-pressed="${i === ink}" aria-label="${i.name}${open ? "" : ", locked: " + i.need}">
        <svg viewBox="0 0 40 40" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="40" height="40" fill="${i.paper}"/><rect x="20" width="20" height="20" fill="${i.gate}"/><circle cx="14" cy="16" r="9" fill="${i.player}"/><circle cx="25" cy="28" r="9" fill="${i.echo}"/></svg></button>`;
    }).join("");
  }

  $("inks").addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    const pick = INKS.find((i) => i.id === button.dataset.ink);
    if (unlocked(pick)) {
      applyInk(pick);
      renderMenu();
      $("inks").querySelector(`[data-ink="${pick.id}"]`).focus();
      $("ink-note").textContent = pick.name;
    } else $("ink-note").textContent = `${pick.name} is locked. ${pick.need} to get it.`;
  });

  function toggleMute() {
    sound.mute(!saved.muted);
    showMute();
  }
  function showMute() {
    $("mute").textContent = saved.muted ? "Sound off" : "Sound on";
    $("mute").setAttribute("aria-pressed", String(saved.muted));
  }

  $("play").onclick = () => begin("free");
  $("daily").onclick = () => begin("daily");
  $("again").onclick = $("restart").onclick = () => begin(mode);
  $("quit").onclick = $("to-menu").onclick = openMenu;
  $("resume").onclick = resume;
  $("continue").onclick = () => { run.player.safe = Math.max(run.player.safe, 60); resume(); };
  $("pause").onclick = pause;
  $("mute").onclick = () => { toggleMute(); $("mute").blur(); };
  $("copy").onclick = async () => {
    const what = mode === "daily" ? `Overprint daily ${dailyKey}` : "Overprint";
    const text = `${what}: ${plural(run.layers, "layer")}, ${run.score.toLocaleString("en-US")} points`;
    try { await navigator.clipboard.writeText(text); $("copy").textContent = "Copied"; }
    catch (e) { $("copy").textContent = "Couldn't copy"; }
  };

  addEventListener("blur", () => { keys.clear(); pause(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  new ResizeObserver(fit).observe($("stage"));

  // --------------------------------------------------------------------- loop

  const TICK = 1 / 60;
  let last = 0, bank = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (state === "paused") return;
    const running = state === "play" || state === "menu";
    if (running) {
      bank += slow > 0 ? dt * 0.15 : dt;
      slow -= dt;
      while (bank >= TICK && (state === "play" || state === "menu")) {
        bank -= TICK;
        run.step(state === "menu" ? bot.input(run) : readInput());
        run.events.splice(0).forEach(handle);
      }
      if (state === "menu" && (run.over || run.layers > 26)) startDemo();
      if (state === "play") sound.beat(run);
    }
    animate(dt);
    draw(running ? Math.min(1, bank / TICK) : 1, now);
    if (state !== "menu") updateHud();
    updateHint(now);
  }

  showMute();
  applyInk(ink);
  openMenu();
  requestAnimationFrame(frame);

  // For poking at a run from the console, and for automated checks.
  window.overprint = { get run() { return run; }, get state() { return state; } };
})();
