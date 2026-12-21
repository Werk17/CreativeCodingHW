/*
 * Overprint: the rules of the game, with no drawing, sound or input.
 *
 * Reach the square and the route you just took comes back as an "echo" that
 * paces it back and forth forever. Everything dangerous on the sheet is
 * something you did earlier, so nothing is random once a run has begun.
 *
 * Run.step(input) advances one 60 Hz tick and pushes to run.events, which the
 * view drains. Kept separate so the balance can be tested in Node.
 */
(function (root) {
  "use strict";

  const RULES = {
    goal: 20, // layers in a finished print
    radius: 11,
    speed: 4.4, // px per tick
    slipTicks: 40,
    slipBoost: 1.5,
    maxSlips: 3,
    maxLives: 3,
    tailLength: 720, // how much trail stays wet enough to close a loop
    minLoopArea: 1200,
    gateHalf: 25,
    wetTicks: 60, // a new echo is harmless while it peels away from you
  };

  function makeRandom(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  function crossing(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
    const det = rx * sy - ry * sx;
    if (Math.abs(det) < 1e-9) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / det;
    const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / det;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + t * rx, y: a.y + t * ry } : null;
  }

  function polygonArea(p) {
    let sum = 0;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) sum += p[j].x * p[i].y - p[i].x * p[j].y;
    return Math.abs(sum) / 2;
  }

  function insidePolygon(x, y, p) {
    let inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      if (p[i].y > y !== p[j].y > y && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) inside = !inside;
    }
    return inside;
  }

  class Echo {
    constructor(path, layer) {
      this.path = path;
      this.layer = layer;
      this.bold = layer % 5 === 0; // every fifth echo is bigger and needs two loops
      this.radius = this.bold ? 18 : RULES.radius;
      this.toughness = this.bold ? 2 : 1;
      this.index = path.length - 1; // starts where you are standing and walks back
      this.dir = -1;
      this.wet = RULES.wetTicks;
      this.grazed = true;
      this.place(this.at(this.index));
      this.px = this.x;
      this.py = this.y;
    }

    at(index) {
      const last = this.path.length - 1;
      const i = Math.min(last, Math.max(0, index));
      const a = this.path[Math.floor(i)], b = this.path[Math.min(last, Math.floor(i) + 1)];
      const f = i - Math.floor(i);
      if (dist(a.x, a.y, b.x, b.y) > 60) return f < 0.5 ? a : b; // wrapped round an edge
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, slip: a.slip };
    }

    // Where the echo will be after `steps` samples, bouncing at both ends.
    ahead(steps) {
      const last = this.path.length - 1;
      if (last < 1) return this.at(0);
      const period = last * 2;
      let phase = (this.dir > 0 ? this.index : period - this.index) + steps;
      phase = ((phase % period) + period) % period;
      return this.at(phase <= last ? phase : period - phase);
    }

    place(p) {
      this.x = p.x;
      this.y = p.y;
      this.hollow = !!p.slip;
    }

    step(rate) {
      this.px = this.x;
      this.py = this.y;
      const last = this.path.length - 1;
      this.index += this.dir * rate;
      if (this.index <= 0) { this.index = Math.min(last, -this.index); this.dir = 1; }
      else if (this.index >= last) { this.index = Math.max(0, last * 2 - this.index); this.dir = -1; }
      this.place(this.at(this.index));
      if (this.wet > 0) this.wet--;
    }

    get solid() { return !this.hollow && this.wet === 0; }
  }

  class Run {
    constructor({ seed = 1, w = 960, h = 640 } = {}) {
      Object.assign(this, { seed, w, h });
      this.random = makeRandom(seed);
      this.tick = 0;
      this.layers = 0;
      this.layerTicks = 0;
      this.score = 0;
      this.lives = RULES.maxLives;
      this.slips = RULES.maxSlips;
      this.cut = 0;
      this.bestLoop = 0;
      this.over = false;
      this.events = [];
      this.echoes = [];
      this.gates = [];
      // The full record of the run. The finished print is drawn from this.
      this.log = { paths: [], loops: [], splats: [], gates: [] };
      const start = { x: w * 0.16, y: h * 0.5 };
      this.player = { x: start.x, y: start.y, px: start.x, py: start.y, vx: 0, vy: 0, dx: 1, dy: 0, slip: 0, safe: 0 };
      this.path = [{ x: start.x, y: start.y, slip: false }];
      this.tail = [{ x: start.x, y: start.y }];
      this.gates.push(start);
      this.openGate();
    }

    emit(type, data) { this.events.push(Object.assign({ type }, data)); }

    spot(margin) {
      return {
        x: margin + this.random() * (this.w - margin * 2),
        y: margin + this.random() * (this.h - margin * 2),
      };
    }

    // Gates depend only on the seed, so a daily print is the same for everyone.
    openGate() {
      const from = this.gates[this.gates.length - 1];
      const reach = Math.hypot(this.w, this.h);
      let best = null, bestScore = -Infinity;
      for (let i = 0; i < 14; i++) {
        const p = this.spot(64);
        const d = dist(p.x, p.y, from.x, from.y);
        const crowd = Math.min(...this.gates.slice(-8).map((g) => dist(p.x, p.y, g.x, g.y)));
        const value = Math.min(d, reach * 0.42) + Math.min(crowd, 130) + this.random() * 90;
        if (value > bestScore) { bestScore = value; best = p; }
      }
      this.gate = best;
      this.gates.push(best);
      this.drops = [];
      for (let i = 0; i < 2; i++) {
        let p = this.spot(50);
        for (let n = 0; n < 8 && (dist(p.x, p.y, best.x, best.y) < 110 || dist(p.x, p.y, from.x, from.y) < 110); n++) p = this.spot(50);
        this.drops.push(p);
      }
    }

    get echoRate() { return Math.min(1.25, 0.72 + this.layers * 0.02); }

    // What the "ink still wet" bonus is worth right now.
    get speedBonus() { return Math.max(0, 100 - Math.floor(Math.max(0, this.layerTicks - 90) / 5)); }

    refill(amount) { this.slips = Math.min(RULES.maxSlips, this.slips + amount); }

    step(input) {
      if (this.over) return;
      this.tick++;
      this.layerTicks++;
      this.move(input);
      this.echoes.forEach((e) => e.step(this.echoRate));
      this.collectDrops();
      this.touchEchoes();
      if (this.over) return;
      const g = this.gate, p = this.player, reach = RULES.gateHalf + RULES.radius * 0.5;
      if (Math.abs(p.x - g.x) < reach && Math.abs(p.y - g.y) < reach) this.finishLayer();
    }

    move(input) {
      const p = this.player;
      p.px = p.x;
      p.py = p.y;
      let ix = input.x || 0, iy = input.y || 0;
      const size = Math.hypot(ix, iy);
      if (size > 1) { ix /= size; iy /= size; }
      if (size > 0.1) {
        const m = Math.hypot(ix, iy);
        p.dx = ix / m;
        p.dy = iy / m;
      }

      if (input.slip && p.slip === 0) {
        if (this.slips >= 1) {
          this.slips -= 1;
          p.slip = RULES.slipTicks;
          this.tail = [];
          this.emit("slip", { x: p.x, y: p.y });
        } else this.emit("empty", { x: p.x, y: p.y });
      }

      if (p.slip > 0) {
        p.slip--;
        p.vx = p.dx * RULES.speed * RULES.slipBoost;
        p.vy = p.dy * RULES.speed * RULES.slipBoost;
        if (p.slip === 0) p.safe = Math.max(p.safe, 9); // never come out of a slip straight into a hit
      } else {
        p.vx += (ix * RULES.speed - p.vx) * 0.3;
        p.vy += (iy * RULES.speed - p.vy) * 0.3;
        if (p.safe > 0) p.safe--;
      }
      p.x += p.vx;
      p.y += p.vy;

      const r = RULES.radius;
      if (p.slip > 0) {
        // The old "collisions off" rule: edges wrap while you slip.
        const x = (p.x + this.w) % this.w, y = (p.y + this.h) % this.h;
        if (Math.abs(x - p.x) > 1 || Math.abs(y - p.y) > 1) this.emit("wrap", { x, y });
        p.x = x;
        p.y = y;
      } else {
        p.x = Math.min(this.w - r, Math.max(r, p.x));
        p.y = Math.min(this.h - r, Math.max(r, p.y));
      }

      // Standing still is not recorded, so echoes never wait around.
      const last = this.path[this.path.length - 1];
      if (dist(p.x, p.y, last.x, last.y) > 0.8) this.path.push({ x: p.x, y: p.y, slip: p.slip > 0 });
      if (p.slip === 0) this.extendTail();
    }

    extendTail() {
      const p = this.player, tail = this.tail;
      const last = tail[tail.length - 1];
      if (last && dist(p.x, p.y, last.x, last.y) < 6) return;
      const next = { x: p.x, y: p.y };
      if (last) {
        for (let i = tail.length - 4; i > 0; i--) {
          const hit = crossing(last, next, tail[i - 1], tail[i]);
          if (!hit) continue;
          const shape = [hit, ...tail.slice(i)];
          if (polygonArea(shape) < RULES.minLoopArea) break;
          this.closeLoop(shape);
          this.tail = [hit, next];
          return;
        }
      }
      tail.push(next);
      let length = 0;
      for (let i = tail.length - 1; i > 0; i--) {
        length += dist(tail[i].x, tail[i].y, tail[i - 1].x, tail[i - 1].y);
        if (length > RULES.tailLength) { tail.splice(0, i); break; }
      }
    }

    closeLoop(shape) {
      const caught = this.echoes.filter((e) => e.wet === 0 && insidePolygon(e.x, e.y, shape));
      caught.forEach((e) => e.toughness--);
      const cut = caught.filter((e) => e.toughness <= 0);
      this.echoes = this.echoes.filter((e) => e.toughness > 0);
      const inside = this.drops.filter((d) => insidePolygon(d.x, d.y, shape));
      this.drops = this.drops.filter((d) => !inside.includes(d));
      inside.forEach((d) => this.takeDrop(d));
      this.cut += cut.length;
      this.bestLoop = Math.max(this.bestLoop, cut.length);
      const points = 150 * cut.length * cut.length; // one big loop beats several small ones
      this.score += points;
      this.log.loops.push({ shape, count: cut.length });
      const x = shape.reduce((s, q) => s + q.x, 0) / shape.length;
      const y = shape.reduce((s, q) => s + q.y, 0) / shape.length;
      this.emit("loop", { shape, cut, cracked: caught.length - cut.length, points, x, y });
    }

    takeDrop(d) {
      this.score += 25;
      this.refill(0.5);
      this.emit("drop", { x: d.x, y: d.y });
    }

    collectDrops() {
      const p = this.player;
      this.drops = this.drops.filter((d) => {
        if (dist(p.x, p.y, d.x, d.y) > 24) return true;
        this.takeDrop(d);
        return false;
      });
    }

    touchEchoes() {
      const p = this.player;
      for (const e of this.echoes) {
        if (!e.solid) continue;
        const d = dist(p.x, p.y, e.x, e.y), touch = (RULES.radius + e.radius) * 0.82; // forgiving on purpose
        if (d > touch + 40) e.grazed = false;
        if (p.slip > 0 || p.safe > 0) continue;
        if (d < touch) { this.hit(e); return; }
        if (d < touch + 15 && !e.grazed) {
          e.grazed = true;
          this.score += 10;
          this.refill(0.15);
          this.emit("graze", { x: (p.x + e.x) / 2, y: (p.y + e.y) / 2 });
        }
      }
    }

    hit(echo) {
      const p = this.player;
      this.lives--;
      p.safe = 110;
      this.echoes = this.echoes.filter((e) => e !== echo); // it costs you both
      this.log.splats.push({ x: p.x, y: p.y, seed: this.tick });
      this.emit("hit", { x: p.x, y: p.y, echo });
      if (this.lives <= 0) {
        this.over = true;
        if (this.path.length > 2) this.log.paths.push(this.path);
        this.emit("over", { x: p.x, y: p.y });
      }
    }

    finishLayer() {
      const points = 100 + this.speedBonus;
      this.score += points;
      this.layers++;
      this.log.paths.push(this.path);
      this.log.gates.push(this.gate);
      const echo = new Echo(this.path, this.layers);
      this.echoes.push(echo);
      this.refill(0.25);
      let healed = false;
      if (this.layers % 5 === 0 && this.lives < RULES.maxLives) { this.lives++; healed = true; }
      const at = this.gate, p = this.player;
      this.path = [{ x: p.x, y: p.y, slip: p.slip > 0 }];
      this.layerTicks = 0;
      this.openGate();
      this.emit("layer", { x: at.x, y: at.y, points, layer: this.layers, echo, healed });
      if (this.layers === RULES.goal) this.emit("finished", {});
    }
  }

  // Plays the demo behind the menu, and stands in for a person in balance tests.
  // `care` 0..1 is how well it reads the echoes.
  class Bot {
    constructor(care = 1, random = Math.random) {
      this.care = care;
      this.random = random;
      this.angle = 0;
      this.turning = 0;
      this.wait = 0;
    }

    danger(run, x, y, ticks) {
      let cost = 0;
      for (const e of run.echoes) {
        if (e.wet > ticks) continue;
        const q = e.ahead(ticks * run.echoRate);
        if (q.slip) continue;
        const gap = dist(x, y, q.x, q.y) - RULES.radius - e.radius;
        if (gap < 4) cost += 900;
        else if (gap < 34) cost += (34 - gap) * 6;
      }
      return cost;
    }

    input(run) {
      const p = run.player;
      if (--this.wait > 0) return this.last;
      this.wait = Math.round(3 + (1 - this.care) * 14);

      // Now and then circle a nearby echo.
      if (this.turning <= 0 && run.echoes.length > 2 && this.random() < 0.05) {
        const near = run.echoes.some((e) => e.wet === 0 && dist(e.x, e.y, p.x, p.y) < 150);
        if (near) { this.turning = 100; this.spin = this.random() < 0.5 ? 1 : -1; }
      }
      let aim = Math.atan2(run.gate.y - p.y, run.gate.x - p.x);
      if (this.turning > 0) {
        this.turning -= this.wait;
        aim = this.angle + this.spin * 0.075 * this.wait;
      }

      let best = aim, bestCost = Infinity;
      for (let i = 0; i < 20; i++) {
        const a = aim + (i * Math.PI) / 10;
        let cost = (1 - Math.cos(a - aim)) * 70;
        for (const t of [6, 12, 18, 26, 36]) {
          const x = p.x + Math.cos(a) * RULES.speed * t, y = p.y + Math.sin(a) * RULES.speed * t;
          if (x < 8 || y < 8 || x > run.w - 8 || y > run.h - 8) cost += 40;
          cost += this.danger(run, x, y, t) * (1.2 - t / 45);
        }
        if (cost < bestCost) { bestCost = cost; best = a; }
      }
      this.angle = best;
      this.last = { x: Math.cos(best), y: Math.sin(best), slip: false };
      if (bestCost > 850 && run.slips >= 1 && p.slip === 0 && p.safe === 0) return { ...this.last, slip: true };
      return this.last;
    }
  }

  const api = { RULES, Run, Echo, Bot, makeRandom, insidePolygon, polygonArea, dist };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Overprint = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
