// The castaway: movement, vitals (health / hunger / warmth), inventory and
// the gather/attack actions the player performs with keyboard and mouse.
import { clamp, dist } from './rng.js';

export const ITEMS = {
  wood:  { name: 'Driftwood', color: '#8a5a2b', icon: 'wood' },
  stone: { name: 'Stone',     color: '#9aa3ad', icon: 'stone' },
  fiber: { name: 'Fiber',     color: '#c9b458', icon: 'fiber' },
  berry: { name: 'Berries',   color: '#c0392b', icon: 'berry' },
  fish:  { name: 'Raw Fish',  color: '#5dade2', icon: 'fish' },
  cooked:{ name: 'Cooked Fish', color: '#e67e22', icon: 'cooked' },
  meat:  { name: 'Wolf Meat', color: '#a93226', icon: 'meat' },
};
export const INVENTORY_ORDER = ['wood', 'stone', 'fiber', 'berry', 'fish', 'cooked', 'meat'];

export class Player {
  constructor(world) {
    this.world = world;
    this.x = 1280; this.y = 880;
    this.dirX = 0; this.dirY = 1;
    this.speed = 175;
    this.hp = 100; this.maxHp = 100;
    this.hunger = 100;
    this.warmth = 100;
    this.inv = { wood: 0, stone: 0, fiber: 0, berry: 0, fish: 0, cooked: 0, meat: 0 };
    this.hasSpear = false;
    this.hasTorch = false;
    this.hasAxe = false;
    this.attackCd = 0;
    this.attackAnim = 0;
    this.hurtFlash = 0;
    this.gatherTarget = null;   // { node } | { spot } | null
    this.gatherProgress = 0;
    this.gatherNeed = 1;
    this.steps = 0;
    this.alive = true;
  }

  addItem(kind, n) { this.inv[kind] = (this.inv[kind] || 0) + n; }
  count(kind) { return this.inv[kind] || 0; }
  totalItems() { return Object.values(this.inv).reduce((a, b) => a + b, 0); }
  spend(cost) {
    for (const [k, v] of Object.entries(cost)) if (this.count(k) < v) return false;
    for (const [k, v] of Object.entries(cost)) this.inv[k] -= v;
    return true;
  }

  move(dt, ax, ay) {
    if (!this.alive) return;
    const len = Math.hypot(ax, ay);
    if (len < 0.01) return;
    ax /= len; ay /= len;
    this.dirX = ax; this.dirY = ay;
    const nx = this.x + ax * this.speed * dt;
    const ny = this.y + ay * this.speed * dt;
    if (this.world.isWalkable(nx, this.y)) this.x = nx;
    if (this.world.isWalkable(this.x, ny)) this.y = ny;
    this.steps += dt * 8;
  }

  // Vitals tick: hunger always drains; cold drains at night, in storms, or
  // in the rain; warmth recovers near a lit fire. Starving or freezing hurts.
  updateVitals(dt, world) {
    if (!this.alive) return;
    this.hunger = clamp(this.hunger - dt * 0.55, 0, 100);
    let coldRate = 0;
    if (world.isNight()) coldRate += 1.1;
    if (world.storm) coldRate += 1.6;
    if (world.warmthNear(this.x, this.y)) coldRate = -6;
    this.warmth = clamp(this.warmth - coldRate * dt, 0, 100);
    if (this.hunger <= 0) this.hp -= dt * 2.2;
    if (this.warmth <= 0) this.hp -= dt * 3.0;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; }
    if (this.attackCd > 0) this.attackCd -= dt;
    if (this.attackAnim > 0) this.attackAnim -= dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
  }

  hurt(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlash = 0.35;
    if (this.hp <= 0) this.alive = false;
  }
  heal(amount) { this.hp = clamp(this.hp + amount, 0, this.maxHp); }

  eat(kind) {
    if (kind === 'berry' && this.count('berry') > 0) {
      this.inv.berry--; this.hunger = clamp(this.hunger + 14, 0, 100); this.hp = clamp(this.hp + 2, 0, 100);
      return true;
    }
    if (kind === 'cooked' && this.count('cooked') > 0) {
      this.inv.cooked--; this.hunger = clamp(this.hunger + 38, 0, 100); this.hp = clamp(this.hp + 8, 0, 100);
      return true;
    }
    if (kind === 'fish' && this.count('fish') > 0) {
      this.inv.fish--; this.hunger = clamp(this.hunger + 10, 0, 100);
      return true;
    }
    return false;
  }

  // Spear swing: hits every wolf inside the arc in front of the player.
  attack(wolves, onHit) {
    if (!this.hasSpear || this.attackCd > 0 || !this.alive) return false;
    this.attackCd = 0.45;
    this.attackAnim = 0.25;
    const reach = 72;
    const ax = this.x + this.dirX * 40, ay = this.y + this.dirY * 40;
    let hitAny = false;
    for (const w of wolves) {
      if (w.hp <= 0) continue;
      if (dist(ax, ay, w.x, w.y) < reach + 22) {
        w.hp -= 26;
        w.fleeTimer = w.hp <= 0 ? 0 : 1.2;
        w.kx = (w.x - this.x) / (dist(w.x, w.y, this.x, this.y) || 1) * 260;
        w.ky = (w.y - this.y) / (dist(w.x, w.y, this.x, this.y) || 1) * 260;
        if (onHit) onHit(w, 26);
        hitAny = true;
      }
    }
    return hitAny;
  }
}
