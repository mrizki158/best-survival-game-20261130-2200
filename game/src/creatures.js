// The threats of Stormcoast: grey wolves with a four-state AI (wander, stalk,
// chase, attack, flee), plus the small wildlife that makes the island feel
// alive — fish that dart in the shallows and gulls that cross the sky.
import { clamp, dist, makeRng } from './rng.js';

export class Wolf {
  constructor(x, y, rng) {
    this.x = x; this.y = y;
    this.hp = 40; this.maxHp = 40;
    this.state = 'wander';
    this.speed = 95;
    this.dirX = 0; this.dirY = 1;
    this.wanderT = 0;
    this.targetX = x; this.targetY = y;
    this.biteCd = 0;
    this.fleeTimer = 0;
    this.kx = 0; this.ky = 0; // knockback velocity
    this.stepPhase = rng() * 6.28;
    this.growlT = 2 + rng() * 4;
  }

  update(dt, player, world, rng) {
    if (this.hp <= 0) return;
    this.stepPhase += dt * 10;
    if (this.biteCd > 0) this.biteCd -= dt;
    if (this.growlT > 0) this.growlT -= dt;
    // Knockback decays; the wolf slides while it recovers.
    if (Math.abs(this.kx) > 1 || Math.abs(this.ky) > 1) {
      this.x += this.kx * dt; this.y += this.ky * dt;
      this.kx *= Math.pow(0.02, dt); this.ky *= Math.pow(0.02, dt);
      return;
    }
    const d = dist(this.x, this.y, player.x, player.y);
    const nearFire = world.warmthNear(this.x, this.y);
    const night = world.isNight();

    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      this.state = 'flee';
      this.runFrom(player.x, player.y, dt, 150);
      return;
    }
    if (nearFire && this.state !== 'flee') { this.state = 'flee'; this.fleeTimer = 1.5; return; }

    if (!player.alive) { this.state = 'wander'; }
    else if (d < 42 && this.biteCd <= 0) {
      this.state = 'attack';
      this.biteCd = 1.1;
      player.hurt(9);
      if (this.onBite) this.onBite(this);
      return;
    } else if (d < 240 && (night || this.state === 'chase' || this.state === 'stalk')) {
      this.state = 'chase';
      this.chase(player, dt, 132);
    } else if (d < 420 && night) {
      this.state = 'stalk';
      this.circle(player, dt, 300);
    } else {
      this.state = 'wander';
      this.wanderT -= dt;
      if (this.wanderT <= 0) {
        this.wanderT = 2 + rng() * 3;
        this.targetX = clamp(this.x + (rng() - 0.5) * 360, 60, 2500);
        this.targetY = clamp(this.y + (rng() - 0.5) * 360, 60, 1700);
      }
      this.moveToward(this.targetX, this.targetY, dt, this.speed * 0.45);
    }
  }

  moveToward(tx, ty, dt, speed) {
    const d = dist(this.x, this.y, tx, ty);
    if (d < 4) return;
    this.dirX = (tx - this.x) / d; this.dirY = (ty - this.y) / d;
    this.x += this.dirX * speed * dt;
    this.y += this.dirY * speed * dt;
  }
  chase(p, dt, speed) { this.moveToward(p.x, p.y, dt, speed); }
  circle(p, dt, radius) {
    // Stalk: circle the player at range, closing slowly — the player sees the
    // danger coming before it arrives.
    const ang = Math.atan2(this.y - p.y, this.x - p.x) + dt * 0.5;
    const tx = p.x + Math.cos(ang) * radius;
    const ty = p.y + Math.sin(ang) * radius;
    this.moveToward(tx, ty, dt, this.speed);
  }
  runFrom(x, y, dt, speed) {
    const d = dist(this.x, this.y, x, y) || 1;
    this.dirX = (this.x - x) / d; this.dirY = (this.y - y) / d;
    this.x += this.dirX * speed * dt;
    this.y += this.dirY * speed * dt;
  }
}

export class Creatures {
  constructor(world, rng) {
    this.world = world;
    this.rng = rng || makeRng(99);
    this.wolves = [];
    this.birds = [];
    this.fish = [];
    this.spawnTimer = 8;
    for (let i = 0; i < 5; i++) this.birds.push(this.newBird(true));
    for (let i = 0; i < 8; i++) this.fish.push(this.newFish());
  }

  newBird(anywhere) {
    return { x: this.rng() * 2560, y: 80 + this.rng() * 300, vx: 40 + this.rng() * 40,
      phase: this.rng() * 6.28, off: anywhere ? this.rng() * 2560 : 0 };
  }
  newFish() {
    // Fish live in the water ring; pick a water tile near the shore.
    for (let tries = 0; tries < 40; tries++) {
      const x = 60 + this.rng() * 2440, y = 60 + this.rng() * 1640;
      if (this.world.isWater(x, y)) return { x, y, vx: 0, vy: 0, t: this.rng() * 6.28 };
    }
    return { x: 200, y: 200, vx: 0, vy: 0, t: 0 };
  }

  // Wolves arrive after dark: one per night plus one per two days survived,
  // capped so the night stays fair. They spawn at the island's edge.
  update(dt, player, world) {
    this.spawnTimer -= dt;
    if (world.isNight() && this.spawnTimer <= 0) {
      this.spawnTimer = 14;
      const want = Math.min(1 + Math.floor(world.day / 2), 4);
      const alive = this.wolves.filter((w) => w.hp > 0).length;
      if (alive < want) {
        const edge = this.rng();
        const x = edge < 0.5 ? 80 + this.rng() * 2400 : (this.rng() < 0.5 ? 90 : 2470);
        const y = edge < 0.5 ? (this.rng() < 0.5 ? 90 : 1670) : 80 + this.rng() * 1600;
        const wolf = new Wolf(x, y, this.rng);
        wolf.onBite = (w) => { if (this.onWolfBite) this.onWolfBite(w); };
        this.wolves.push(wolf);
      }
    }
    for (const w of this.wolves) w.update(dt, player, world, this.rng);
    this.wolves = this.wolves.filter((w) => w.hp > 0 || w.deathT < 1.5);
    for (const w of this.wolves) if (w.hp <= 0) w.deathT = (w.deathT || 0) + dt;

    for (const b of this.birds) {
      b.x += b.vx * dt; b.phase += dt * 6;
      if (b.x > 2600) Object.assign(b, this.newBird(false), { x: -40 });
    }
    for (const f of this.fish) {
      f.t += dt;
      f.x += Math.sin(f.t * 0.7) * 14 * dt;
      f.y += Math.cos(f.t * 0.5) * 10 * dt;
      if (this.world.isWater(f.x, f.y) === false) Object.assign(f, this.newFish());
    }
  }

  wolvesAlive() { return this.wolves.filter((w) => w.hp > 0); }
}
