// The island of Stormcoast: terrain, resource nodes, the day-night cycle and
// the weather. Everything is generated from one seed so the world is the same
// on every load; staged screenshots reuse the same island.
import { makeRng, hash2, clamp, lerp } from './rng.js';

export const TILE = 40;
export const WORLD_W = 2560;
export const WORLD_H = 1760;
export const DAY_LENGTH = 150; // seconds per full day/night cycle

// Terrain kinds, painted per tile.
export const T = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, ROCK: 4 };

export class World {
  constructor(seed) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.tiles = new Uint8Array((WORLD_W / TILE) * (WORLD_H / TILE));
    this.nodes = [];      // gatherable resource nodes
    this.fishSpots = [];  // shore fishing spots
    this.buildings = [];  // player-built structures
    this.time = 0.22;     // 0..1 across the day; 0.22 = bright morning
    this.day = 1;
    this.storm = null;    // { t, duration, strength } while a storm runs
    this.stormTimer = 55 + this.rng() * 40; // seconds until the first storm
    this.lightning = 0;   // flash timer, 0 when idle
    this.generateTerrain();
    this.scatterNodes();
  }

  tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= WORLD_W / TILE || ty >= WORLD_H / TILE) return T.WATER;
    return this.tiles[ty * (WORLD_W / TILE) + tx];
  }
  terrainAt(x, y) { return this.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)); }
  isWater(x, y) { return this.terrainAt(x, y) === T.WATER; }
  isWalkable(x, y) {
    if (x < 24 || y < 24 || x > WORLD_W - 24 || y > WORLD_H - 24) return false;
    return this.terrainAt(x, y) !== T.WATER;
  }

  generateTerrain() {
    const cols = WORLD_W / TILE, rows = WORLD_H / TILE;
    const cx = cols / 2, cy = rows / 2;
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const dx = (tx - cx) / (cols / 2), dy = (ty - cy) / (rows / 2);
        const d = Math.sqrt(dx * dx + dy * dy);
        // Wobbly coastline: the island edge breathes with a hash field.
        const wobble = (hash2(tx, ty, this.seed + 5) - 0.5) * 0.22 + (hash2(tx * 3, ty * 3, this.seed + 9) - 0.5) * 0.1;
        let kind;
        if (d + wobble > 0.98) kind = T.WATER;
        else if (d + wobble > 0.86) kind = T.SAND;
        else kind = T.GRASS;
        // A rocky ridge across the north and a pond in the south-east.
        const ridge = Math.abs(ty - 7) < 2 && tx > 12 && tx < 50;
        const pond = Math.hypot(tx - 48, ty - 34) < 4.5;
        if (ridge && kind !== T.WATER) kind = T.ROCK;
        if (pond && kind === T.GRASS) kind = T.WATER;
        // Forest patches in the interior.
        if (kind === T.GRASS && hash2(tx, ty, this.seed + 21) > 0.62) kind = T.FOREST;
        this.tiles[ty * cols + tx] = kind;
      }
    }
  }

  scatterNodes() {
    const rng = this.rng;
    const cols = WORLD_W / TILE, rows = WORLD_H / TILE;
    const tryPlace = (kind, count, terrainOk) => {
      let placed = 0, guard = 0;
      while (placed < count && guard++ < 4000) {
        const x = 60 + rng() * (WORLD_W - 120);
        const y = 60 + rng() * (WORLD_H - 120);
        const t = this.terrainAt(x, y);
        if (!terrainOk.includes(t)) continue;
        if (this.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 70)) continue;
        this.nodes.push(this.makeNode(kind, x, y));
        placed++;
      }
    };
    tryPlace('tree', 46, [T.GRASS, T.FOREST]);
    tryPlace('rock', 30, [T.GRASS, T.ROCK, T.SAND]);
    tryPlace('bush', 26, [T.GRASS, T.FOREST]);
    tryPlace('tuft', 34, [T.GRASS, T.SAND]);
    // Fishing spots: sand tiles next to water.
    let spots = 0, guard = 0;
    while (spots < 6 && guard++ < 2000) {
      const tx = 2 + Math.floor(rng() * (cols - 4));
      const ty = 2 + Math.floor(rng() * (rows - 4));
      if (this.tileAt(tx, ty) !== T.SAND) continue;
      const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.tileAt(tx + dx, ty + dy) === T.WATER);
      if (!nearWater) continue;
      this.fishSpots.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, bob: rng() * 6.28 });
      spots++;
    }
  }

  makeNode(kind, x, y) {
    const base = { tree: { hp: 3, yield: 'wood', amount: 2 }, rock: { hp: 3, yield: 'stone', amount: 2 },
      bush: { hp: 2, yield: 'berry', amount: 3 }, tuft: { hp: 1, yield: 'fiber', amount: 2 } }[kind];
    return { kind, x, y, hp: base.hp, maxHp: base.hp, yield: base.yield, amount: base.amount,
      sway: Math.random() * 6.28, regrow: 0 };
  }

  // A node is exhausted when harvested; it regrows after a while so the
  // island never runs dry.
  update(dt) {
    // Advance the clock; crossing midnight starts a new day.
    this.time += dt / DAY_LENGTH;
    if (this.time >= 1) { this.time -= 1; this.day++; }
    for (const n of this.nodes) {
      if (n.hp <= 0) {
        n.regrow += dt;
        if (n.regrow > 45) { n.hp = n.maxHp; n.regrow = 0; }
      }
    }
    // Storms: roll one in, let it rage, then let it pass.
    if (!this.storm) {
      this.stormTimer -= dt;
      if (this.stormTimer <= 0) {
        this.storm = { t: 0, duration: 18 + this.rng() * 14, strength: 0.6 + this.rng() * 0.4 };
        if (Math.random() < 0.8 && this.onStormStart) this.onStormStart();
      }
    } else {
      this.storm.t += dt;
      if (this.storm.t > this.storm.duration) {
        this.storm = null;
        this.stormTimer = 70 + this.rng() * 60;
      } else if (this.storm.strength > 0.75 && this.rng() < dt * 0.12) {
        this.lightning = 0.35;
        if (this.onLightning) this.onLightning();
      }
    }
    if (this.lightning > 0) this.lightning -= dt;
  }

  // 0 = deep night, 1 = full day. Smooth dawn/dusk ramps.
  daylight() {
    const t = this.time;
    if (t < 0.42) return 1;
    if (t < 0.52) return lerp(1, 0.12, (t - 0.42) / 0.1);
    if (t < 0.9) return 0.12;
    if (t < 0.98) return lerp(0.12, 1, (t - 0.9) / 0.08);
    return 1;
  }
  isNight() { return this.daylight() < 0.5; }
  timeLabel() {
    const h = Math.floor(this.time * 24);
    const m = Math.floor((this.time * 24 - h) * 60);
    return `Day ${this.day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  // Sun/moon position on the HUD dial: 0..1 around the circle.
  sunAngle() { return this.time * Math.PI * 2 - Math.PI / 2; }

  nearestNode(x, y, maxDist, kind) {
    let best = null, bestD = maxDist;
    for (const n of this.nodes) {
      if (n.hp <= 0) continue;
      if (kind && n.kind !== kind) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) { best = n; bestD = d; }
    }
    return best;
  }
  nearestFishSpot(x, y, maxDist) {
    let best = null, bestD = maxDist;
    for (const s of this.fishSpots) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bestD) { best = s; bestD = d; }
    }
    return best;
  }
  nearestBuilding(x, y, maxDist, kind) {
    let best = null, bestD = maxDist;
    for (const b of this.buildings) {
      if (kind && b.kind !== kind) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < bestD) { best = b; bestD = d; }
    }
    return best;
  }
  // Light sources for the night renderer: lit campfires, torches, signal fire.
  lightSources() {
    const out = [];
    for (const b of this.buildings) {
      if (b.kind === 'campfire' && b.lit) out.push({ x: b.x, y: b.y, r: 190, warm: true });
      if (b.kind === 'signal' && b.lit) out.push({ x: b.x, y: b.y, r: 260, warm: true });
      if (b.kind === 'shelter') out.push({ x: b.x, y: b.y, r: 60, warm: true });
    }
    return out;
  }
  warmthNear(x, y) {
    return this.lightSources().some((l) => Math.hypot(l.x - x, l.y - y) < l.r);
  }
}
