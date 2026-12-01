// STORMCOAST — Tidebound Survival. Boots the game, runs the loop, wires the
// systems together (world, player, gathering, crafting, creatures, quests)
// and keeps the camera on the castaway. Deterministic staged scenes for the
// screenshots live in shots.js and are reached with ?shot=<name>.
import { World } from './world.js';
import { Player } from './player.js';
import { Gatherer } from './gather.js';
import { Crafting, RECIPES } from './crafting.js';
import { Creatures } from './creatures.js';
import { QuestLog, MEDALS } from './quests.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';
import { makeRng, clamp, lerp } from './rng.js';

const VIEW_W = 1280, VIEW_H = 800;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.input = new Input(canvas);
    this.sound = new SoundBank();
    this.renderer = new Renderer(canvas);
    this.rng = makeRng(7);
    this.state = 'title'; // title | playing | paused | gameover | won
    this.mode = 'story';
    this.camera = { x: 0, y: 0 };
    this.floats = [];   // floating "+N" labels
    this.toasts = [];   // quest-complete banners
    this.contextLabel = '';
    this.statusText = '';
    this.titleHint = '';
    this.rescueTimer = 0;
    this.frozen = false; // staged screenshots stop the clock
    this.now = 0;
    this.last = performance.now();
    this.newGame('story');
  }

  newGame(mode) {
    this.mode = mode;
    this.world = new World(7);
    this.player = new Player(this.world);
    this.creatures = new Creatures(this.world, makeRng(99));
    this.quests = new QuestLog(mode);
    this.gatherer = new Gatherer(this.player, this.world, this.fx());
    this.crafting = new Crafting(this.player, this.world, this.fx());
    this.creatures.onWolfBite = (w) => { this.sound.wolfBite(); this.addFloat(w.x, w.y - 30, '-9 HP', '#ff6b5e'); };
    this.world.onStormStart = () => { this.addToast('⛈ A storm rolls in — get near the fire!'); };
    this.world.onLightning = () => { this.sound.thunder(); };
    this.floats = [];
    this.toasts = [];
    this.rescueTimer = 0;
    this.state = 'title';
    this.frozen = false;
    this.centerCamera();
  }

  // The effects object the subsystems call back into: floats, sounds and
  // quest-stat hooks. Kept in one place so the loop stays readable.
  fx() {
    return {
      addFloat: (x, y, text, color) => this.addFloat(x, y, text, color),
      sound: this.sound,
      onGathered: (kind, n) => { this.quests.stats.gathered[kind] = (this.quests.stats.gathered[kind] || 0) + n; },
      onCooked: () => { this.quests.stats.cooked++; },
      onCrafted: (recipe) => { this.quests.stats.crafted[recipe.id] = (this.quests.stats.crafted[recipe.id] || 0) + 1; },
      onBuilt: (recipe) => {
        this.quests.stats.built[recipe.kind] = (this.quests.stats.built[recipe.kind] || 0) + 1;
        this.quests.stats.builtTotal++;
      },
      onSleep: () => this.sleepThroughNight(),
      onSignalLit: () => { this.quests.stats.signalLit = true; this.rescueTimer = 6; },
    };
  }

  addFloat(x, y, text, color) {
    this.floats.push({ x, y, text, color, life: 1.6, maxLife: 1.6 });
  }
  addToast(text) {
    this.toasts.push({ text, life: 4 });
  }

  centerCamera() {
    this.camera.x = clamp(this.player.x - VIEW_W / 2, 0, 2560 - VIEW_W);
    this.camera.y = clamp(this.player.y - VIEW_H / 2, 0, 1760 - VIEW_H);
  }

  // Sleeping skips the night: dawn breaks, the player heals, snares are
  // checked and a new day begins.
  sleepThroughNight() {
    const w = this.world;
    w.time = 0.02;
    w.day++;
    this.player.heal(30);
    this.player.hunger = clamp(this.player.hunger - 12, 0, 100);
    const caught = this.crafting.morningCatch();
    this.addToast(caught > 0 ? `☀ Day ${w.day} — your snare caught ${caught} hare${caught > 1 ? 's' : ''}!` : `☀ Day ${w.day} — you slept through the night.`);
    this.sound.questDone();
  }

  start(mode) {
    this.newGame(mode);
    this.state = 'playing';
  }

  tick(dt) {
    this.now += dt;
    if (this.frozen) return; // staged screenshot: render the frozen frame
    const input = this.input;

    if (this.state === 'title') {
      if (input.wasPressed('enter')) this.start('story');
      else if (input.wasPressed('f')) this.start('free');
      return;
    }
    if (this.state === 'gameover' || this.state === 'won') {
      if (input.wasPressed('r')) this.start(this.mode);
      return;
    }
    if (input.wasPressed('p') || input.wasPressed('escape')) {
      if (this.state === 'playing') this.state = 'paused';
      else if (this.state === 'paused') this.state = 'playing';
    }
    if (this.state === 'paused') return;
    if (input.wasPressed('m')) this.sound.toggleMute();

    const p = this.player;
    const w = this.world;

    // Movement.
    p.move(dt, input.axisX(), input.axisY());
    // Gathering / interacting (hold E, or click a nearby node).
    const holding = input.down('e');
    const clickedNear = input.clicked && Math.hypot(input.clickedWorldX - p.x, input.clickedWorldY - p.y) < 90;
    this.statusText = this.gatherer.update(dt, holding, clickedNear) || '';
    // Attack on click (when not gathering and not placing a building).
    if (input.clicked && !this.crafting.open) {
      const nearNode = w.nearestNode(p.x, p.y, 64) || w.nearestFishSpot(p.x, p.y, 70);
      if (!nearNode) {
        const hit = p.attack(this.creatures.wolvesAlive(), (wolf, dmg) => {
          this.addFloat(wolf.x, wolf.y - 28, `-${dmg}`, '#ff8a7a');
          this.sound.swing();
          if (wolf.hp <= 0) {
            this.quests.stats.wolvesSlain++;
            p.addItem('meat', 1);
            this.addFloat(wolf.x, wolf.y - 44, '+1 Wolf Meat', '#ffb347');
            this.sound.wolfDie();
          }
        });
        if (p.hasSpear && !hit) this.sound.swing();
      }
    }
    // Eat.
    if (input.wasPressed('q') && p.eat('berry')) { this.quests.stats.mealsEaten++; this.sound.eat(); }
    if (input.wasPressed('r') && p.eat('cooked')) { this.quests.stats.mealsEaten++; this.sound.eat(); }
    // Craft panel.
    if (input.wasPressed('b')) {
      this.crafting.open = !this.crafting.open;
      if (!this.crafting.open) this.crafting.selected = RECIPES[0];
    }
    if (this.crafting.open) {
      for (const r of RECIPES) {
        if (input.wasPressed(r.key)) {
          const msg = this.crafting.craft(r);
          if (msg) this.statusText = msg;
          if (r.place) this.crafting.selected = r;
        }
      }
      if (input.wasPressed('escape')) this.crafting.open = false;
      // Click the panel's recipe rows.
      if (input.clicked) {
        const mx = input.mouseX, my = input.mouseY;
        RECIPES.forEach((r, i) => {
          const ry = 150 + 34 + i * 46;
          if (mx > 28 && mx < 472 && my > ry && my < ry + 42) {
            const msg = this.crafting.craft(r);
            if (msg) this.statusText = msg;
            if (r.place) this.crafting.selected = r;
          }
        });
      }
      // Place the selected building.
      if (input.clicked && this.crafting.selected && this.crafting.selected.place) {
        const mx = input.mouseWorldX, my = input.mouseWorldY;
        if (!(mx > 28 && mx < 472 && my > 150 && my < 150 + 30 + RECIPES.length * 46 + 30)) {
          this.crafting.placeSelected(mx, my);
        }
      }
    }
    // Collect a caught snare by walking up and pressing E.
    const snare = w.nearestBuilding(p.x, p.y, 70, 'snare');
    if (snare && snare.caught && input.wasPressed('e')) this.crafting.collectSnare(snare);

    // World, creatures, vitals.
    const prevDay = w.day;
    w.update(dt);
    if (w.day !== prevDay && w.day > prevDay) {
      // A new day dawns: snares are checked at first light.
      const caught = this.crafting.morningCatch();
      if (caught > 0) this.addToast(`☀ Day ${w.day} — your snare caught ${caught} hare${caught > 1 ? 's' : ''}!`);
    }
    this.creatures.update(dt, p, w);
    p.updateVitals(dt, w);
    this.sound.tickCrackle(dt, w.warmthNear(p.x, p.y));

    // Storm survived: the storm ends while the player is still alive.
    if (w.storm && !this._stormActive) this._stormActive = true;
    if (!w.storm && this._stormActive) {
      this._stormActive = false;
      this.quests.stats.stormsSurvived++;
      this.addToast('⛈ You rode out the storm.');
    }

    // Quests.
    const live = { ...this.quests.stats, day: w.day };
    const done = this.quests.update(live);
    for (const name of done) {
      this.addToast(`✓ Quest complete: ${name}`);
      this.sound.questDone();
    }
    for (const m of this.quests.medals) {
      if (!this._medalsSeen) this._medalsSeen = new Set();
      if (!this._medalsSeen.has(m)) {
        this._medalsSeen.add(m);
        const def = MEDALS.find((d) => d.id === m);
        if (def) this.addToast(`★ Medal earned: ${def.name} — ${def.desc}`);
      }
    }

    // Rescue countdown once the signal fire burns.
    if (this.rescueTimer > 0) {
      this.rescueTimer -= dt;
      if (this.rescueTimer <= 0) this.state = 'won';
    }
    if (!p.alive) this.state = 'gameover';

    // Camera follows, clamped to the island.
    const tx = clamp(p.x - VIEW_W / 2, 0, 2560 - VIEW_W);
    const ty = clamp(p.y - VIEW_H / 2, 0, 1760 - VIEW_H);
    this.camera.x = lerp(this.camera.x, tx, Math.min(1, dt * 6));
    this.camera.y = lerp(this.camera.y, ty, Math.min(1, dt * 6));
    this.input.updateWorldMouse(this.camera.x, this.camera.y);

    // Floating labels rise and fade; toasts expire.
    for (const f of this.floats) { f.y -= dt * 24; f.life -= dt; }
    this.floats = this.floats.filter((f) => f.life > 0);
    for (const t of this.toasts) t.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);

    // Context prompt for the nearest interaction.
    const ctx = this.gatherer.contextAt();
    this.contextLabel = ctx ? ctx.label : (this.statusText || '');
    if (this.statusText && !ctx) this.contextLabel = this.statusText;
  }

  frame(nowMs) {
    const dt = Math.min(0.05, (nowMs - this.last) / 1000);
    this.last = nowMs;
    this.tick(dt);
    this.renderer.render(this, this.now);
    this.input.endFrame();
    requestAnimationFrame((t) => this.frame(t));
  }
}

// Boot: read ?shot= from the URL for staged screenshots, ?seed= to vary the
// island. A shot starts the game immediately and freezes the simulation so
// the frame is identical on every capture.
function boot() {
  const canvas = document.getElementById('game');
  const game = new Game(canvas);
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    game.start('story');
    stageShot(game, shot);
    game.frozen = true;
    game.centerCamera();
  }
  requestAnimationFrame((t) => game.frame(t));
  // Debug handle for automated play-testing; harmless in normal play.
  window.__game = game;
  return game;
}

export const game = boot();
