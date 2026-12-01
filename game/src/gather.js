// Gathering: chopping trees, mining stone, picking berries and fiber, and
// fishing at the shore. Hold E (or click a node) to fill the progress ring;
// the yield lands in the inventory with a floating "+N" label.
import { dist } from './rng.js';

export const NODE_LABEL = {
  tree: 'Driftwood Tree', rock: 'Stone Outcrop', bush: 'Berry Bush', tuft: 'Fiber Grass',
};
export const NODE_VERB = {
  tree: 'Chopping', rock: 'Mining', bush: 'Picking', tuft: 'Gathering',
};

export class Gatherer {
  constructor(player, world, fx) {
    this.player = player;
    this.world = world;
    this.fx = fx; // { addFloat(x, y, text, color), sound }
  }

  stillNear(p) {
    const t = p.gatherTarget;
    if (!t) return false;
    return Math.hypot(t.x - p.x, t.y - p.y) < 95;
  }

  // What the player can do right here: the nearest node, fish spot, lit
  // campfire (cook) or shelter (sleep) inside interaction range.
  contextAt() {
    const p = this.player;
    const node = this.world.nearestNode(p.x, p.y, 64);
    if (node) return { type: 'node', node, label: `E — ${NODE_VERB[node.kind]} ${NODE_LABEL[node.kind]}` };
    const spot = this.world.nearestFishSpot(p.x, p.y, 70);
    if (spot) return { type: 'fish', spot, label: 'E — Fish at the shore' };
    const fire = this.world.nearestBuilding(p.x, p.y, 80, 'campfire');
    if (fire && fire.lit && p.count('fish') > 0) return { type: 'cook', fire, label: 'E — Cook fish at the campfire' };
    if (fire && fire.lit && p.count('meat') > 0) return { type: 'cookmeat', fire, label: 'E — Cook wolf meat at the campfire' };
    const shelter = this.world.nearestBuilding(p.x, p.y, 80, 'shelter');
    if (shelter) return { type: 'sleep', shelter, label: 'E — Sleep in the shelter (skip the night)' };
    const signal = this.world.nearestBuilding(p.x, p.y, 90, 'signal');
    if (signal && !signal.lit) return { type: 'signal', signal, label: 'E — Light the signal fire' };
    return null;
  }

  // Hold-to-gather: returns a status string for the HUD while active. A click
  // on a nearby node latches the gather until it finishes or the player walks
  // away, so mouse-only play works too.
  update(dt, holding, clicked) {
    const p = this.player;
    const ctx = this.contextAt();
    const latched = p.gatherTarget && this.stillNear(p);
    const want = holding || clicked || latched;
    if (!want || !ctx) {
      if (p.gatherTarget) { p.gatherTarget = null; p.gatherProgress = 0; }
      return null;
    }
    if (ctx.type === 'cook') return this.cookFish(ctx, dt);
    if (ctx.type === 'cookmeat') return this.cookMeat(ctx, dt);
    if (ctx.type === 'sleep') return this.sleep(ctx, dt);
    if (ctx.type === 'signal') return this.lightSignal(ctx, dt);
    const target = ctx.type === 'node' ? ctx.node : ctx.spot;
    if (p.gatherTarget !== target) { p.gatherTarget = target; p.gatherProgress = 0; }
    const rate = ctx.type === 'node' && ctx.node.kind === 'tree' && p.hasAxe ? 2 : 1;
    p.gatherProgress += dt * rate;
    const need = ctx.type === 'fish' ? 1.6 : ctx.type === 'node' ? (ctx.node.kind === 'tuft' ? 0.7 : 1.1) : 1;
    p.gatherNeed = need;
    if (p.gatherProgress >= need) {
      p.gatherProgress = 0;
      p.gatherTarget = null;
      return this.finish(ctx);
    }
    return ctx.type === 'node'
      ? `${NODE_VERB[ctx.node.kind]}… ${Math.floor((p.gatherProgress / need) * 100)}%`
      : `Fishing… ${Math.floor((p.gatherProgress / need) * 100)}%`;
  }

  finish(ctx) {
    const p = this.player;
    if (ctx.type === 'node') {
      const n = ctx.node;
      n.hp -= 1;
      const amount = n.amount;
      p.addItem(n.yield, amount);
      this.fx.addFloat(n.x, n.y - 24, `+${amount} ${n.yield}`, '#ffe08a');
      this.fx.sound.chop();
      if (this.fx.onGathered) this.fx.onGathered(n.yield, amount);
      return `+${amount} ${n.yield}`;
    }
    // Fishing: mostly fish, sometimes a lucky double catch.
    const lucky = Math.random() < 0.2;
    p.addItem('fish', lucky ? 2 : 1);
    this.fx.addFloat(ctx.spot.x, ctx.spot.y - 20, lucky ? '+2 fish!' : '+1 fish', '#7fd4ff');
    this.fx.sound.splash();
    if (this.fx.onGathered) this.fx.onGathered('fish', lucky ? 2 : 1);
    return lucky ? '+2 fish!' : '+1 fish';
  }

  cookFish(ctx, dt) {
    const p = this.player;
    if (p.gatherTarget !== ctx.fire) { p.gatherTarget = ctx.fire; p.gatherProgress = 0; }
    p.gatherProgress += dt;
    p.gatherNeed = 1.2;
    if (p.gatherProgress >= 1.2) {
      p.gatherProgress = 0; p.gatherTarget = null;
      p.inv.fish--; p.addItem('cooked', 1);
      this.fx.addFloat(p.x, p.y - 30, '+1 Cooked Fish', '#ffb347');
      this.fx.sound.eat();
      if (this.fx.onCooked) this.fx.onCooked();
      return '+1 Cooked Fish';
    }
    return `Cooking… ${Math.floor((p.gatherProgress / 1.2) * 100)}%`;
  }

  cookMeat(ctx, dt) {
    const p = this.player;
    if (p.gatherTarget !== ctx.fire) { p.gatherTarget = ctx.fire; p.gatherProgress = 0; }
    p.gatherProgress += dt;
    p.gatherNeed = 1.2;
    if (p.gatherProgress >= 1.2) {
      p.gatherProgress = 0; p.gatherTarget = null;
      p.inv.meat--; p.addItem('cooked', 2);
      this.fx.addFloat(p.x, p.y - 30, '+2 Cooked Meals', '#ffb347');
      this.fx.sound.eat();
      if (this.fx.onCooked) this.fx.onCooked();
      return '+2 Cooked Meals';
    }
    return `Cooking… ${Math.floor((p.gatherProgress / 1.2) * 100)}%`;
  }

  sleep(ctx, dt) {
    const p = this.player;
    if (p.gatherTarget !== ctx.shelter) { p.gatherTarget = ctx.shelter; p.gatherProgress = 0; }
    p.gatherProgress += dt;
    p.gatherNeed = 1.5;
    if (p.gatherProgress >= 1.5) {
      p.gatherProgress = 0; p.gatherTarget = null;
      if (this.fx.onSleep) this.fx.onSleep();
      return 'Slept through the night';
    }
    return `Sleeping… ${Math.floor((p.gatherProgress / 1.5) * 100)}%`;
  }

  lightSignal(ctx, dt) {
    const p = this.player;
    if (p.gatherTarget !== ctx.signal) { p.gatherTarget = ctx.signal; p.gatherProgress = 0; }
    p.gatherProgress += dt;
    p.gatherNeed = 1.0;
    if (p.gatherProgress >= 1.0) {
      p.gatherProgress = 0; p.gatherTarget = null;
      ctx.signal.lit = true;
      this.fx.sound.fireLit();
      if (this.fx.onSignalLit) this.fx.onSignalLit();
      return 'Signal fire lit — rescue is coming!';
    }
    return `Lighting… ${Math.floor((p.gatherProgress / 1.0) * 100)}%`;
  }
}
