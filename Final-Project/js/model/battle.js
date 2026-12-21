// The rules of a battle: no drawing, sound or input, so matches can be
// simulated in Node. Side 0 is the player (left), side 1 the beasts (right).
import { WORLD, UNITS, TRAINABLE, ECONOMY, WORKS, TOWER, FIRE, LATE } from "./data.js";

export const TICK = 1 / 30;

export function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSide(index, { roster, income = 1, bonus = {} }) {
  const hp = Math.round(TOWER.hp * (1 + (bonus.walls || 0)));
  return {
    index,
    dir: index ? -1 : 1,
    x: index ? WORLD.length - WORLD.towerX : WORLD.towerX,
    roster,
    incomeScale: income,
    mana: ECONOMY.start + (bonus.purse || 0),
    hp, maxHp: hp,
    damage: 1 + (bonus.steel || 0),
    health: 1 + (bonus.drill || 0),
    fireDamage: 1 + (bonus.fire || 0),
    fireWait: FIRE.wait - (bonus.fire || 0) * 20,
    fire: FIRE.first,
    works: { well: 0, weapons: 0, armour: 0 },
    waits: Object.fromEntries(TRAINABLE.map((k) => [k, 0])),
    hold: false,
    shot: 0,
    killed: 0,
    trained: 0,
  };
}

export class Battle {
  constructor(level, { roster, bonus = {}, seed = 1 }) {
    this.level = level;
    this.random = makeRandom(seed);
    this.time = 0;
    this.units = [];
    this.shots = [];
    this.fires = [];
    this.events = [];
    this.winner = -1;
    this.nextId = 1;
    this.bossDue = !!level.boss;
    this.sides = [makeSide(0, { roster, bonus }), makeSide(1, { roster: level.foes, income: level.income })];
  }

  emit(type, data) { this.events.push({ type, ...data }); }

  // ----------------------------------------------------------- what you can do

  income(side) {
    return (ECONOMY.income + side.works.well * ECONOMY.wellGain) * side.incomeScale;
  }

  armySize(index) { return this.units.reduce((n, u) => n + (u.side === index), 0); }

  canTrain(index, kind) {
    const side = this.sides[index];
    return this.winner < 0 && side.roster.includes(kind) && side.mana >= UNITS[kind].cost && side.waits[kind] <= 0 && this.armySize(index) < ECONOMY.maxArmy;
  }

  train(index, kind) {
    if (!this.canTrain(index, kind)) return false;
    const side = this.sides[index];
    side.mana -= UNITS[kind].cost;
    side.waits[kind] = UNITS[kind].wait;
    side.trained++;
    this.spawn(index, kind);
    return true;
  }

  spawn(index, kind) {
    const side = this.sides[index], stats = UNITS[kind];
    const hp = stats.hp * side.health * (1 + side.works.armour * WORKS.armour.gain);
    const x = side.x + side.dir * 30;
    const unit = {
      id: this.nextId++, kind, side: index, x, px: x, hp, maxHp: hp,
      depth: this.random(), // where it walks, front to back; only for looks
      reach: stats.range - this.random() * Math.min(14, stats.range * 0.3),
      cool: 0, wind: 0, swing: 0, walked: this.random() * 60, moving: true, target: null, hurt: 0, charge: kind === "rider",
    };
    this.units.push(unit);
    this.emit("train", { unit });
    return unit;
  }

  workCost(index, work) {
    const level = this.sides[index].works[work];
    return level < WORKS[work].costs.length ? WORKS[work].costs[level] : Infinity;
  }

  build(index, work) {
    const side = this.sides[index], cost = this.workCost(index, work);
    if (this.winner >= 0 || side.mana < cost) return false;
    side.mana -= cost;
    side.works[work]++;
    if (work === "armour") {
      // Troops already in the field are refitted too.
      const before = side.works.armour - 1;
      const ratio = (1 + side.works.armour * WORKS.armour.gain) / (1 + before * WORKS.armour.gain);
      for (const u of this.units) if (u.side === index) { u.hp *= ratio; u.maxHp *= ratio; }
    }
    this.emit("build", { side: index, work, level: side.works[work] });
    return true;
  }

  firestorm(index, x) {
    const side = this.sides[index];
    if (side.fire > 0 || this.winner >= 0) return false;
    side.fire = side.fireWait;
    this.fires.push({ side: index, x: Math.max(0, Math.min(WORLD.length, x)), left: FIRE.fall });
    this.emit("cast", { x, side: index });
    return true;
  }

  // -------------------------------------------------------------------- a tick

  step() {
    if (this.winner >= 0) return;
    const dt = TICK;
    this.time += dt;
    for (const side of this.sides) {
      side.mana = Math.min(999, side.mana + this.income(side) * dt);
      for (const k in side.waits) side.waits[k] = Math.max(0, side.waits[k] - dt);
      side.fire = Math.max(0, side.fire - dt);
      this.towerShoots(side, dt);
    }
    for (const u of this.units) this.act(u, dt);
    this.land(dt);
    this.bury();
    const beast = this.sides[1];
    if (this.bossDue && beast.hp < beast.maxHp * this.level.boss) {
      this.bossDue = false;
      this.emit("boss", { unit: this.spawn(1, "boss") });
    }
    for (const side of this.sides) {
      if (side.hp <= 0 && this.winner < 0) {
        this.winner = 1 - side.index;
        this.emit("fall", { side: side.index });
      }
    }
  }

  // Distance from a unit to the face of the enemy tower.
  towerGap(u) {
    const foe = this.sides[1 - u.side];
    return Math.abs(foe.x - u.x) - WORLD.towerHalf;
  }

  findTarget(u) {
    const stats = UNITS[u.kind];
    if (u.kind === "siege" && this.towerGap(u) <= u.reach) return "tower";
    let best = null, bestGap = Infinity;
    for (const e of this.units) {
      if (e.side === u.side || e.hp <= 0) continue;
      if (stats.passes && stats.passes.includes(e.kind)) continue;
      const ahead = (e.x - u.x) * this.sides[u.side].dir;
      if (ahead < -45) continue;
      const gap = Math.abs(e.x - u.x) - (e.kind === "boss" ? 45 : 0);
      if (gap <= u.reach && gap < bestGap) { best = e; bestGap = gap; }
    }
    return best || (this.towerGap(u) <= u.reach * (stats.ranged ? 1 : 0.6) ? "tower" : null);
  }

  act(u, dt) {
    const stats = UNITS[u.kind], side = this.sides[u.side];
    u.px = u.x;
    u.hurt = Math.max(0, u.hurt - dt);
    u.cool -= dt;
    u.moving = false;
    if (u.wind > 0) {
      u.wind -= dt;
      if (u.wind <= 0) this.strike(u);
    }
    u.swing = Math.max(0, u.swing - dt);
    if (u.swing > 0) return;

    const target = this.findTarget(u);
    if (target) {
      if (u.cool <= 0) {
        u.target = target;
        u.cool = stats.every;
        u.swing = Math.min(0.5, stats.every * 0.7);
        u.wind = u.swing * 0.5;
      }
      return;
    }
    if (side.hold && u.kind !== "boss") {
      const line = side.x + side.dir * (WORLD.rally - WORLD.towerX - (stats.ranged ? 110 : 0));
      if ((u.x - line) * side.dir >= 0) return;
    }
    const step = stats.speed * dt;
    u.x += side.dir * step;
    u.walked += step;
    u.moving = true;
  }

  strike(u) {
    const stats = UNITS[u.kind], target = u.target;
    const toTower = target === "tower";
    if (!toTower && (!target || target.hp <= 0) && !stats.splash) return;
    const foe = this.sides[1 - u.side];
    const x = toTower ? foe.x - this.sides[u.side].dir * WORLD.towerHalf : target.x;
    const power = stats.damage * this.power(u.side) * (u.charge ? 2 : 1);
    if (u.charge) { u.charge = false; this.emit("charge", { x: u.x, unit: u }); }
    if (stats.ranged) {
      const time = 0.18 + Math.abs(x - u.x) / (u.kind === "siege" ? 330 : 620);
      this.shots.push({ from: u.x, to: x, kind: u.kind, side: u.side, target, power, left: time, time, depth: u.depth });
      this.emit("shoot", { x: u.x, kind: u.kind });
    } else {
      this.emit("clash", { x, kind: u.kind });
      this.deliver(u.kind, u.side, target, x, power);
    }
  }

  power(index) {
    const side = this.sides[index];
    return side.damage * (1 + side.works.weapons * WORKS.weapons.gain);
  }

  deliver(kind, from, target, x, power) {
    const stats = UNITS[kind], against = stats.against;
    if (target === "tower") {
      this.hurtTower(1 - from, power * (against.tower ?? 1));
      if (!stats.splash) return;
    }
    if (stats.splash) {
      for (const e of this.units) {
        if (e.side !== from && Math.abs(e.x - x) <= stats.splash) this.hurt(e, power * (against[e.kind] ?? 1) * (e === target ? 1 : 0.7), from, kind);
      }
    } else this.hurt(target, power * (against[target.kind] ?? 1), from, kind);
  }

  hurt(u, amount, from, kind) {
    if (u.hp <= 0) return;
    u.hp -= amount;
    u.hurt = 0.18;
    this.emit("hurt", { x: u.x, unit: u, amount, kind, blocked: kind === "archer" && u.kind === "shield" });
    if (u.hp <= 0) {
      const side = this.sides[from];
      side.killed++;
      side.mana = Math.min(999, side.mana + UNITS[u.kind].cost * ECONOMY.bounty);
    }
  }

  hurtTower(index, amount) {
    const side = this.sides[index];
    const late = 1 + Math.max(0, this.time - LATE) / 45;
    side.hp = Math.max(0, side.hp - amount * late);
    this.emit("tower", { side: index, amount });
  }

  towerShoots(side, dt) {
    side.shot -= dt;
    if (side.shot > 0) return;
    let best = null, gap = TOWER.range + WORLD.towerHalf;
    for (const e of this.units) {
      const d = Math.abs(e.x - side.x);
      if (e.side !== side.index && e.hp > 0 && d < gap) { best = e; gap = d; }
    }
    if (!best) return;
    side.shot = TOWER.every;
    const time = 0.2 + gap / 620;
    this.shots.push({ from: side.x, to: best.x, kind: "archer", side: side.index, target: best, power: TOWER.damage, left: time, time, depth: best.depth, high: true });
    this.emit("shoot", { x: side.x, kind: "archer" });
  }

  land(dt) {
    for (const s of this.shots) {
      s.left -= dt;
      if (s.target !== "tower" && s.target.hp > 0 && !UNITS[s.kind].splash) s.to = s.target.x;
      if (s.left > 0) continue;
      if (s.target !== "tower" && s.target.hp <= 0 && !UNITS[s.kind].splash) continue;
      this.deliver(s.kind, s.side, s.target, s.to, s.power);
      this.emit("land", { x: s.to, kind: s.kind });
    }
    this.shots = this.shots.filter((s) => s.left > 0);
    for (const f of this.fires) {
      f.left -= dt;
      if (f.left > 0) continue;
      const power = FIRE.damage * this.sides[f.side].fireDamage;
      for (const e of this.units) if (e.side !== f.side && Math.abs(e.x - f.x) < FIRE.radius) this.hurt(e, power, f.side, "fire");
      this.emit("burn", { x: f.x });
    }
    this.fires = this.fires.filter((f) => f.left > 0);
  }

  bury() {
    for (const u of this.units) if (u.hp <= 0) this.emit("die", { unit: u, x: u.x });
    this.units = this.units.filter((u) => u.hp > 0);
  }

  // Where the armies meet, for the camera.
  front() {
    let a = this.sides[0].x, b = this.sides[1].x;
    for (const u of this.units) {
      if (u.side === 0) a = Math.max(a, u.x);
      else b = Math.min(b, u.x);
    }
    return (a + b) / 2;
  }
}
