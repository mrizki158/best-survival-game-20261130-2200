// Every pixel of Stormcoast: the island, the sea, the creatures, the player,
// the night lighting, the rain, and the whole HUD — bars, day dial, inventory,
// quests, medals, prompts, the craft panel and the title / end screens.
import { TILE, T } from './world.js';
import { clamp, lerp, hash2 } from './rng.js';
import { ITEMS, INVENTORY_ORDER } from './player.js';
import { RECIPES } from './crafting.js';
import { MEDALS } from './quests.js';

const VIEW_W = 1280, VIEW_H = 800;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = VIEW_W; this.lightCanvas.height = VIEW_H;
  }

  render(game, now) {
    const ctx = this.ctx;
    const { world, player, camera } = game;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    this.drawTerrain(ctx, world, camera, now);
    this.drawFishSpots(ctx, world, now);
    this.drawNodes(ctx, world, camera);
    this.drawBuildings(ctx, world, now);
    this.drawCreatures(ctx, game, now);
    this.drawPlayer(ctx, game, now);
    this.drawParticles(ctx, game);
    ctx.restore();
    this.drawWeather(ctx, game, now);
    this.drawLighting(ctx, game);
    this.drawHUD(ctx, game, now);
  }

  // ---- world ----

  drawTerrain(ctx, world, camera, now) {
    const cols = 2560 / TILE, rows = 1760 / TILE;
    const x0 = Math.max(0, Math.floor(camera.x / TILE)), x1 = Math.min(cols - 1, Math.ceil((camera.x + VIEW_W) / TILE));
    const y0 = Math.max(0, Math.floor(camera.y / TILE)), y1 = Math.min(rows - 1, Math.ceil((camera.y + VIEW_H) / TILE));
    const daylight = world.daylight();
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const kind = world.tiles[ty * cols + tx];
        const px = tx * TILE, py = ty * TILE;
        const v = hash2(tx, ty, world.seed);
        if (kind === T.WATER) {
          const wave = Math.sin(now * 1.6 + tx * 0.9 + ty * 0.6) * 4;
          ctx.fillStyle = daylight > 0.5 ? '#1d5f8a' : '#0e2f4d';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(255,255,255,0.10)';
          ctx.fillRect(px + 6, py + 10 + wave, 22, 2);
          ctx.fillRect(px + 14, py + 26 - wave, 16, 2);
        } else if (kind === T.SAND) {
          ctx.fillStyle = v > 0.5 ? '#d9c48a' : '#d2bd80';
          ctx.fillRect(px, py, TILE, TILE);
          if (v > 0.82) { ctx.fillStyle = '#c4a96b'; ctx.fillRect(px + 8 + v * 12, py + 10, 3, 3); }
        } else if (kind === T.GRASS) {
          ctx.fillStyle = v > 0.5 ? '#5d9b4a' : '#548f43';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.strokeStyle = 'rgba(0,0,0,0.12)';
          ctx.beginPath(); ctx.moveTo(px + 8 + v * 20, py + 12); ctx.lineTo(px + 10 + v * 20, py + 20); ctx.stroke();
        } else if (kind === T.FOREST) {
          ctx.fillStyle = v > 0.5 ? '#3f7a37' : '#386e31';
          ctx.fillRect(px, py, TILE, TILE);
        } else {
          ctx.fillStyle = v > 0.5 ? '#8d8578' : '#7d7568';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(0,0,0,0.15)';
          ctx.fillRect(px + 6, py + 26, 28, 4);
        }
      }
    }
    // Pond in the south-east is water already; draw its reeds.
    ctx.strokeStyle = '#2f6b2f'; ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const rx = 1900 + hash2(i, 3, 7) * 160, ry = 1330 + hash2(i, 11, 7) * 90;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 3, ry - 14); ctx.stroke();
    }
  }

  drawFishSpots(ctx, world, now) {
    for (const s of world.fishSpots) {
      const bob = Math.sin(now * 2 + s.bob) * 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.x, s.y + bob, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(s.x, s.y + bob, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('FISHING', s.x, s.y - 20 + bob);
    }
  }

  drawNodes(ctx, world, camera) {
    for (const n of world.nodes) {
      if (n.x < camera.x - 60 || n.x > camera.x + VIEW_W + 60 || n.y < camera.y - 60 || n.y > camera.y + VIEW_H + 60) continue;
      if (n.hp <= 0) { // stump / picked remains
        ctx.fillStyle = '#6b4a26';
        ctx.fillRect(n.x - 8, n.y - 4, 16, 8);
        continue;
      }
      const sway = Math.sin(Date.now() / 900 + n.sway) * 2;
      if (n.kind === 'tree') {
        ctx.fillStyle = '#6b4a26'; ctx.fillRect(n.x - 4, n.y - 6, 8, 22);
        ctx.fillStyle = '#2f6b2f';
        ctx.beginPath(); ctx.moveTo(n.x - 20 + sway, n.y - 4); ctx.lineTo(n.x + sway, n.y - 52); ctx.lineTo(n.x + 20 + sway, n.y - 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#3a7d3a';
        ctx.beginPath(); ctx.moveTo(n.x - 14 + sway, n.y - 22); ctx.lineTo(n.x + sway, n.y - 62); ctx.lineTo(n.x + 14 + sway, n.y - 22); ctx.closePath(); ctx.fill();
      } else if (n.kind === 'rock') {
        ctx.fillStyle = '#9aa3ad';
        ctx.beginPath(); ctx.moveTo(n.x - 16, n.y + 8); ctx.lineTo(n.x - 10, n.y - 14); ctx.lineTo(n.x + 8, n.y - 18); ctx.lineTo(n.x + 18, n.y + 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#7c8590';
        ctx.beginPath(); ctx.moveTo(n.x - 6, n.y - 10); ctx.lineTo(n.x + 6, n.y - 12); ctx.lineTo(n.x + 2, n.y + 2); ctx.closePath(); ctx.fill();
      } else if (n.kind === 'bush') {
        ctx.fillStyle = '#2f6b2f';
        ctx.beginPath(); ctx.arc(n.x - 8, n.y, 12, 0, Math.PI * 2); ctx.arc(n.x + 8, n.y - 4, 12, 0, Math.PI * 2); ctx.arc(n.x, n.y - 10, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c0392b';
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(n.x - 12 + i * 8, n.y - 12 + (i % 2) * 8, 3, 0, Math.PI * 2); ctx.fill(); }
      } else {
        ctx.strokeStyle = '#c9b458'; ctx.lineWidth = 2;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath(); ctx.moveTo(n.x + i * 5, n.y + 6); ctx.quadraticCurveTo(n.x + i * 6, n.y - 8, n.x + i * 8, n.y - 14); ctx.stroke();
        }
      }
      // Damage pips on a half-harvested node.
      if (n.hp < n.maxHp) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`${n.hp}/${n.maxHp}`, n.x, n.y - 58);
      }
    }
  }

  drawBuildings(ctx, world, now) {
    for (const b of world.buildings) {
      if (b.kind === 'campfire') {
        ctx.fillStyle = '#8d8578';
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * 16, b.y + Math.sin(a) * 10, 5, 0, Math.PI * 2); ctx.fill();
        }
        if (b.lit) this.drawFlame(ctx, b.x, b.y - 4, 16, now);
        else { ctx.strokeStyle = '#6b4a26'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x - 10, b.y - 4); ctx.lineTo(b.x + 10, b.y - 4); ctx.moveTo(b.x - 8, b.y + 4); ctx.lineTo(b.x + 8, b.y + 4); ctx.stroke(); }
      } else if (b.kind === 'shelter') {
        ctx.fillStyle = '#b08954';
        ctx.beginPath(); ctx.moveTo(b.x - 34, b.y + 16); ctx.lineTo(b.x, b.y - 34); ctx.lineTo(b.x + 34, b.y + 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8a6a3e';
        ctx.beginPath(); ctx.moveTo(b.x - 12, b.y + 16); ctx.lineTo(b.x, b.y - 10); ctx.lineTo(b.x + 12, b.y + 16); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#5d4423'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(b.x, b.y - 34); ctx.lineTo(b.x, b.y + 16); ctx.stroke();
      } else if (b.kind === 'snare') {
        ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
        ctx.strokeRect(b.x - 14, b.y - 10, 28, 20);
        ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI * 2); ctx.stroke();
        if (b.caught) {
          ctx.fillStyle = '#a93226';
          ctx.beginPath(); ctx.ellipse(b.x, b.y, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('CAUGHT!', b.x, b.y - 18);
        }
      } else if (b.kind === 'signal') {
        ctx.fillStyle = '#6b4a26';
        ctx.beginPath(); ctx.moveTo(b.x - 26, b.y + 18); ctx.lineTo(b.x, b.y - 26); ctx.lineTo(b.x + 26, b.y + 18); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#4a3419'; ctx.lineWidth = 3;
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(b.x + i * 10, b.y + 18); ctx.lineTo(b.x + i * 6, b.y - 12); ctx.stroke(); }
        if (b.lit) {
          this.drawFlame(ctx, b.x, b.y - 20, 30, now);
          ctx.fillStyle = 'rgba(200,200,200,0.5)';
          for (let i = 0; i < 5; i++) {
            const sy = b.y - 50 - ((now * 22 + i * 18) % 90);
            ctx.beginPath(); ctx.arc(b.x + Math.sin(now + i) * 8, sy, 7 + i, 0, Math.PI * 2); ctx.fill();
          }
        } else {
          ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('SIGNAL FIRE — light it (E)', b.x, b.y - 40);
        }
      }
    }
  }

  drawFlame(ctx, x, y, size, now) {
    const f = Math.sin(now * 11) * 0.15 + Math.sin(now * 23) * 0.08;
    const h = size * (1 + f);
    ctx.fillStyle = '#e67e22';
    ctx.beginPath(); ctx.moveTo(x - size * 0.7, y); ctx.quadraticCurveTo(x - size * 0.5, y - h, x, y - h * 1.25); ctx.quadraticCurveTo(x + size * 0.5, y - h, x + size * 0.7, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath(); ctx.moveTo(x - size * 0.4, y); ctx.quadraticCurveTo(x - size * 0.25, y - h * 0.6, x, y - h * 0.8); ctx.quadraticCurveTo(x + size * 0.25, y - h * 0.6, x + size * 0.4, y); ctx.closePath(); ctx.fill();
  }

  // ---- creatures & player ----

  drawCreatures(ctx, game, now) {
    const { creatures, world } = game;
    for (const f of creatures.fish) {
      if (!world.isWater(f.x, f.y)) continue;
      ctx.fillStyle = 'rgba(127,212,255,0.9)';
      ctx.beginPath(); ctx.ellipse(f.x, f.y, 7, 3, Math.sin(f.t) * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    for (const b of creatures.birds) {
      ctx.strokeStyle = 'rgba(20,30,40,0.8)'; ctx.lineWidth = 2;
      const flap = Math.sin(b.phase) * 4;
      ctx.beginPath(); ctx.moveTo(b.x - 8, b.y + flap); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x + 8, b.y + flap); ctx.stroke();
    }
    for (const w of creatures.wolves) {
      if (w.hp <= 0) { // fallen wolf fades
        ctx.globalAlpha = Math.max(0, 1 - (w.deathT || 0));
        ctx.fillStyle = '#5d6d7e';
        ctx.beginPath(); ctx.ellipse(w.x, w.y + 6, 22, 8, 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        continue;
      }
      const run = w.state === 'chase' || w.state === 'flee';
      const bob = run ? Math.sin(w.stepPhase) * 2 : 0;
      ctx.fillStyle = '#3a4a5a';
      ctx.beginPath(); ctx.ellipse(w.x, w.y + bob, 30, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5d6d7e';
      ctx.beginPath(); ctx.ellipse(w.x, w.y + bob, 27, 12, 0, 0, Math.PI * 2); ctx.fill();
      // Head, ears, snout, tail.
      const hx = w.x + w.dirX * 22, hy = w.y + w.dirY * 8 + bob;
      ctx.beginPath(); ctx.arc(hx, hy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a5a6a';
      ctx.beginPath(); ctx.moveTo(hx - 6, hy - 8); ctx.lineTo(hx - 3, hy - 16); ctx.lineTo(hx, hy - 8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx + 2, hy - 8); ctx.lineTo(hx + 5, hy - 16); ctx.lineTo(hx + 8, hy - 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2c3e50';
      ctx.beginPath(); ctx.arc(hx + w.dirX * 8, hy + w.dirY * 3, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5d6d7e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(w.x - w.dirX * 22, w.y + bob); ctx.lineTo(w.x - w.dirX * 34, w.y - 8 + bob); ctx.stroke();
      // Eyes glow at night.
      if (world.isNight()) {
        ctx.fillStyle = '#ffdd33';
        ctx.beginPath(); ctx.arc(hx + w.dirX * 4 - 3, hy - 3, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(hx + w.dirX * 4 + 3, hy - 3, 3, 0, Math.PI * 2); ctx.fill();
      }
      // HP bar when hurt.
      if (w.hp < w.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(w.x - 18, w.y - 26, 36, 5);
        ctx.fillStyle = '#e74c3c'; ctx.fillRect(w.x - 18, w.y - 26, 36 * (w.hp / w.maxHp), 5);
      }
      if (w.state === 'stalk' || w.state === 'chase') {
        ctx.fillStyle = '#ff6b5e'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(w.state === 'chase' ? '!' : '…', w.x, w.y - 30);
      }
    }
  }

  drawPlayer(ctx, game, now) {
    const { player, world } = game;
    const p = player;
    if (!p.alive) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 10, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    const walk = Math.sin(p.steps) * 3;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Cloak body.
    ctx.fillStyle = p.hurtFlash > 0 ? '#ff8a7a' : '#2e6f8e';
    ctx.beginPath(); ctx.moveTo(p.x - 13, p.y + 14); ctx.lineTo(p.x - 9, p.y - 8); ctx.lineTo(p.x + 9, p.y - 8); ctx.lineTo(p.x + 13, p.y + 14); ctx.closePath(); ctx.fill();
    // Hooded head.
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath(); ctx.arc(p.x, p.y - 14, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e6f8e';
    ctx.beginPath(); ctx.arc(p.x, p.y - 16, 10, Math.PI, 0); ctx.fill();
    // Direction eyes.
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(p.x + p.dirX * 3 - 3, p.y - 14 + p.dirY * 2, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x + p.dirX * 3 + 3, p.y - 14 + p.dirY * 2, 1.6, 0, Math.PI * 2); ctx.fill();
    // Spear in hand.
    if (p.hasSpear) {
      const ang = p.attackAnim > 0 ? -1.2 + (0.25 - p.attackAnim) * 8 : -0.5;
      ctx.save();
      ctx.translate(p.x + p.dirX * 10, p.y);
      ctx.rotate(ang);
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -26); ctx.stroke();
      ctx.fillStyle = '#c0c8d0';
      ctx.beginPath(); ctx.moveTo(-4, -26); ctx.lineTo(0, -36); ctx.lineTo(4, -26); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Torch flame in the off hand.
    if (p.hasTorch) {
      this.drawFlame(ctx, p.x - p.dirX * 12, p.y - 6, 7, now);
    }
    // Gather progress ring.
    if (p.gatherTarget && p.gatherProgress > 0) {
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(p.x, p.y - 30, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(p.x, p.y - 30, 16, -Math.PI / 2, -Math.PI / 2 + (p.gatherProgress / p.gatherNeed) * Math.PI * 2); ctx.stroke();
    }
    // Craft ghost preview.
    if (game.crafting.open && game.crafting.selected && game.crafting.selected.place) {
      const ok = game.crafting.placementOk(game.input.mouseWorldX, game.input.mouseWorldY);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = ok ? '#8aff9e' : '#ff6b5e';
      const gx = game.input.mouseWorldX, gy = game.input.mouseWorldY;
      ctx.beginPath(); ctx.arc(gx, gy, 26, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(game.crafting.selected.name, gx, gy - 32);
    }
  }

  drawParticles(ctx, game) {
    for (const f of game.floats) {
      ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  // ---- weather & light ----

  drawWeather(ctx, game, now) {
    const { world } = game;
    if (world.lightning > 0) {
      ctx.fillStyle = `rgba(220,230,255,${world.lightning * 1.4})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (world.storm) {
      ctx.strokeStyle = 'rgba(200,215,230,0.7)'; ctx.lineWidth = 1.5;
      const n = 120;
      for (let i = 0; i < n; i++) {
        const rx = ((i * 137.5 + now * 420) % (VIEW_W + 80)) - 40;
        const ry = ((i * 89.3 + now * 640) % (VIEW_H + 40)) - 20;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 10, ry + 22); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(120,140,160,0.12)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  drawLighting(ctx, game) {
    const { world, player } = game;
    const darkness = (1 - world.daylight()) * 0.88;
    if (darkness < 0.03 && !world.storm) return;
    const lc = this.lightCanvas.getContext('2d');
    lc.clearRect(0, 0, VIEW_W, VIEW_H);
    lc.fillStyle = `rgba(8,12,34,${Math.min(0.92, darkness + (world.storm ? 0.12 : 0))})`;
    lc.fillRect(0, 0, VIEW_W, VIEW_H);
    lc.globalCompositeOperation = 'destination-out';
    const cam = game.camera;
    const holes = [...world.lightSources(), { x: player.x, y: player.y, r: player.hasTorch ? 150 : 70, warm: false }];
    for (const h of holes) {
      const sx = h.x - cam.x, sy = h.y - cam.y;
      if (sx < -h.r || sx > VIEW_W + h.r || sy < -h.r || sy > VIEW_H + h.r) continue;
      const g = lc.createRadialGradient(sx, sy, 8, sx, sy, h.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath(); lc.arc(sx, sy, h.r, 0, Math.PI * 2); lc.fill();
    }
    lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.lightCanvas, 0, 0);
  }

  // ---- HUD ----

  bar(ctx, x, y, w, h, frac, color, label, text) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#222';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(label, x + 4, y + h - 4);
    if (text) { ctx.textAlign = 'right'; ctx.fillText(text, x + w - 4, y + h - 4); }
  }

  drawHUD(ctx, game, now) {
    const { world, player, quests, input } = game;
    if (game.state === 'title') { this.drawTitle(ctx, game); return; }
    // Top-left vitals panel.
    ctx.fillStyle = 'rgba(10,20,30,0.72)';
    ctx.fillRect(12, 12, 300, 108);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.strokeRect(12.5, 12.5, 300, 108);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('MARIN — CASTAWAY', 22, 32);
    ctx.fillStyle = '#9fd4ff'; ctx.font = '12px sans-serif';
    ctx.fillText(`Rank: ${quests.rankName()}`, 22, 50);
    this.bar(ctx, 22, 56, 280, 14, player.hp / player.maxHp, '#e74c3c', '♥ HEALTH', `${Math.ceil(player.hp)}`);
    this.bar(ctx, 22, 74, 280, 14, player.hunger / 100, '#e67e22', '🍖 HUNGER', `${Math.ceil(player.hunger)}`);
    this.bar(ctx, 22, 92, 280, 14, player.warmth / 100, '#3498db', '🔥 WARMTH', `${Math.ceil(player.warmth)}`);
    // Day / time dial, top centre.
    const cx = VIEW_W / 2, cy = 40;
    const dayFrac = world.daylight();
    ctx.fillStyle = dayFrac > 0.5 ? '#7ec8ee' : dayFrac > 0.2 ? '#e8915a' : '#141c33';
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    const ang = world.sunAngle();
    const sx = cx + Math.cos(ang) * 22, sy = cy + Math.sin(ang) * 22;
    ctx.fillStyle = world.isNight() ? '#f5f0dc' : '#ffdf5e';
    ctx.beginPath(); ctx.arc(sx, sy, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(sx, sy, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(world.timeLabel(), cx, cy + 56);
    ctx.fillStyle = world.storm ? '#ff9d5c' : '#9fd4ff'; ctx.font = 'bold 12px sans-serif';
    ctx.fillText(world.storm ? '⛈ STORM — get warm!' : world.isNight() ? '☾ NIGHT — wolves hunt' : '☀ DAY — gather & build', cx, cy + 74);
    // Top-right score / medals.
    ctx.fillStyle = 'rgba(10,20,30,0.72)';
    ctx.fillRect(VIEW_W - 212, 12, 200, 108);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.strokeRect(VIEW_W - 211.5, 12.5, 200, 108);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${quests.score()}`, VIEW_W - 200, 32);
    ctx.font = '12px sans-serif'; ctx.fillStyle = '#ffe08a';
    ctx.fillText(`Quests ${quests.done.length}/12   Wolves ${quests.stats.wolvesSlain}`, VIEW_W - 200, 50);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
    ctx.fillText('MEDALS', VIEW_W - 200, 68);
    let mx = VIEW_W - 200;
    for (const m of MEDALS) {
      const got = quests.medals.has(m.id);
      ctx.fillStyle = got ? '#ffd700' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(mx + 9, 84, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = got ? '#222' : '#888';
      ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('★', mx + 9, 88);
      mx += 30;
    }
    ctx.fillStyle = '#bbb'; ctx.font = '10px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('First Light · Wolfslayer · Builder', VIEW_W - 200, 102);
    ctx.fillText('Full Belly · Storm Rider · Rescued', VIEW_W - 200, 114);
    // Quest tracker, right side.
    const qx = VIEW_W - 272, qy = 140;
    ctx.fillStyle = 'rgba(10,20,30,0.72)';
    const qh = game.state === 'playing' ? 132 : 100;
    ctx.fillRect(qx, qy, 260, qh);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.strokeRect(qx + 0.5, qy + 0.5, 260, qh);
    ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(quests.mode === 'story' ? '⚑ QUESTS — DAY GOALS' : '⚑ FREE SURVIVAL — no quest chain', qx + 12, qy + 20);
    if (quests.mode === 'story') {
      const cur = quests.current();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
      ctx.fillText(cur ? `▶ ${cur.name}` : '✓ All quests done!', qx + 12, qy + 42);
      ctx.fillStyle = '#cfe8ff'; ctx.font = '12px sans-serif';
      if (cur) ctx.fillText(cur.hint, qx + 12, qy + 60);
      ctx.fillStyle = '#9fb6c8'; ctx.font = '12px sans-serif';
      quests.nextTwo().forEach((q, i) => ctx.fillText(`· ${q.name}`, qx + 12, qy + 80 + i * 16));
    } else {
      ctx.fillStyle = '#cfe8ff'; ctx.font = '12px sans-serif';
      ctx.fillText(`Survive as many days as you can.`, qx + 12, qy + 42);
      ctx.fillText(`Wolves grow bolder every night.`, qx + 12, qy + 60);
    }
    // Inventory bar, bottom.
    const iw = 62, gap = 6;
    const totalW = INVENTORY_ORDER.length * (iw + gap) - gap;
    const ix0 = (VIEW_W - totalW) / 2, iy = VIEW_H - 64;
    ctx.fillStyle = 'rgba(10,20,30,0.72)';
    ctx.fillRect(ix0 - 10, iy - 26, totalW + 20, 62);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('INVENTORY  —  B craft · E gather · Click attack · Q berries · R cooked fish', ix0 - 8, iy - 10);
    INVENTORY_ORDER.forEach((kind, i) => {
      const x = ix0 + i * (iw + gap);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, iy, iw, 36);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.strokeRect(x + 0.5, iy + 0.5, iw, 36);
      this.drawItemIcon(ctx, kind, x + 14, iy + 18);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(String(player.count(kind)), x + iw - 6, iy + 22);
      ctx.fillStyle = '#bbb'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(ITEMS[kind].name, x + iw / 2, iy + 48);
    });
    // Context prompt, above the inventory.
    if (game.contextLabel && game.state === 'playing') {
      ctx.fillStyle = 'rgba(10,20,30,0.8)';
      const w = ctx.measureText(game.contextLabel).width + 24;
      ctx.fillRect((VIEW_W - w) / 2, VIEW_H - 118, w, 26);
      ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(game.contextLabel, VIEW_W / 2, VIEW_H - 100);
    }
    // Craft panel.
    if (game.crafting.open) this.drawCraftPanel(ctx, game);
    // Toasts (quest completions).
    game.toasts.forEach((t, i) => {
      ctx.globalAlpha = clamp(t.life / 1, 0, 1);
      ctx.fillStyle = 'rgba(20,40,20,0.85)';
      const w = ctx.measureText(t.text).width + 30;
      ctx.fillRect((VIEW_W - w) / 2, 150 + i * 34, w, 28);
      ctx.fillStyle = '#8aff9e'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(t.text, VIEW_W / 2, 150 + i * 34 + 19);
    });
    ctx.globalAlpha = 1;
    // Danger vignette when hurt.
    if (player.hurtFlash > 0) {
      ctx.fillStyle = `rgba(200,30,30,${player.hurtFlash * 0.5})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (game.state === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
      ctx.font = '16px sans-serif';
      ctx.fillText('Press P / Esc to resume · M mute', VIEW_W / 2, VIEW_H / 2 + 30);
    }
    if (game.state === 'gameover') this.drawEnd(ctx, game, false);
    if (game.state === 'won') this.drawEnd(ctx, game, true);
  }

  drawItemIcon(ctx, kind, x, y) {
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'wood') { ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-8, -3, 20, 6); ctx.fillStyle = '#6b4a26'; ctx.beginPath(); ctx.arc(12, 0, 4, 0, Math.PI * 2); ctx.fill(); }
    else if (kind === 'stone') { ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.moveTo(-8, 5); ctx.lineTo(-4, -7); ctx.lineTo(6, -6); ctx.lineTo(9, 5); ctx.closePath(); ctx.fill(); }
    else if (kind === 'fiber') { ctx.strokeStyle = '#c9b458'; ctx.lineWidth = 2; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 4, 6); ctx.lineTo(i * 5, -8); ctx.stroke(); } }
    else if (kind === 'berry') { ctx.fillStyle = '#c0392b'; for (const [bx, by] of [[-5, -2], [4, -4], [0, 5]]) { ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill(); } }
    else if (kind === 'fish') { ctx.fillStyle = '#5dade2'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(14, -4); ctx.lineTo(14, 4); ctx.closePath(); ctx.fill(); }
    else if (kind === 'cooked') { ctx.fillStyle = '#e67e22'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f1c40f'; ctx.beginPath(); ctx.arc(-3, -6, 3, 0, Math.PI * 2); ctx.fill(); }
    else if (kind === 'meat') { ctx.fillStyle = '#a93226'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f5e6d0'; ctx.beginPath(); ctx.arc(9, -3, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  drawCraftPanel(ctx, game) {
    const { player, crafting } = game;
    const pw = 460, ph = 30 + RECIPES.length * 46 + 30;
    const px = 20, py = 150;
    ctx.fillStyle = 'rgba(10,20,30,0.88)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.5; ctx.strokeRect(px + 0.5, py + 0.5, pw, ph);
    ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('⚒ CRAFT & BUILD  —  click a recipe, then the ground', px + 14, py + 24);
    RECIPES.forEach((r, i) => {
      const ry = py + 34 + i * 46;
      const afford = crafting.canAfford(r);
      const have = crafting.alreadyHave(r);
      const sel = crafting.selected === r;
      ctx.fillStyle = sel ? 'rgba(255,224,138,0.25)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(px + 8, ry, pw - 16, 42);
      ctx.fillStyle = afford && !have ? '#8aff9e' : have ? '#9fb6c8' : '#ff8a7a';
      ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`[${r.key}] ${r.name}`, px + 16, ry + 17);
      ctx.fillStyle = '#cfe8ff'; ctx.font = '12px sans-serif';
      ctx.fillText(r.desc, px + 16, ry + 34);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(have ? 'OWNED' : crafting.costText(r.cost), px + pw - 16, ry + 17);
      if (!afford && !have) { ctx.fillStyle = '#ff8a7a'; ctx.font = '11px sans-serif'; ctx.fillText('need more', px + pw - 16, ry + 34); }
    });
    ctx.fillStyle = '#bbb'; ctx.font = '12px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('B / Esc closes · tools craft instantly · buildings follow your mouse', px + 14, py + ph - 10);
  }

  drawTitle(ctx, game) {
    ctx.fillStyle = 'rgba(6,14,22,0.82)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 64px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('STORMCOAST', VIEW_W / 2, 170);
    ctx.fillStyle = '#9fd4ff'; ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Tidebound Survival — a castaway, an island, one storm after another', VIEW_W / 2, 210);
    ctx.fillStyle = '#fff'; ctx.font = '17px sans-serif';
    const lines = [
      'Washed up with nothing. Gather driftwood, stone, fiber and berries —',
      'build a campfire, a shelter and a signal fire, and get rescued.',
      'At night the grey wolves hunt. In a storm the cold bites. Hunger never waits.',
      '',
      '5 gatherable resources · 7 crafts & buildings · 12 story quests · free survival mode',
      'Wolf AI that stalks, chases and flees · day-night cycle · storms · medals & ranks',
      '',
      'ENTER — Story (12 quests)        F — Free Survival',
      'WASD / arrows move · E gather & interact · Mouse click attack / place',
      'B craft & build · 1-7 recipes · Q eat berries · R eat cooked fish · P pause · M mute',
    ];
    lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 270 + i * 28));
    ctx.fillStyle = '#8aff9e'; ctx.font = 'bold 18px sans-serif';
    ctx.fillText(game.titleHint || 'Press ENTER to begin the story', VIEW_W / 2, 620);
    ctx.fillStyle = '#7f93a5'; ctx.font = '13px sans-serif';
    ctx.fillText('Tidebound Engine · original art, sounds and names · no network, runs offline', VIEW_W / 2, 660);
  }

  drawEnd(ctx, game, won) {
    ctx.fillStyle = 'rgba(6,14,22,0.85)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = won ? '#8aff9e' : '#ff8a7a';
    ctx.font = 'bold 52px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(won ? 'RESCUED!' : 'THE COAST CLAIMS YOU', VIEW_W / 2, 260);
    ctx.fillStyle = '#fff'; ctx.font = '20px sans-serif';
    ctx.fillText(won
      ? 'The signal fire was seen. A boat comes through the grey water — you made it home.'
      : 'Hunger, cold or teeth — the island keeps what it takes. Try again, castaway.', VIEW_W / 2, 310);
    const q = game.quests;
    ctx.font = '18px sans-serif';
    ctx.fillText(`Days survived: ${game.world.day}   ·   Quests done: ${q.done.length}/12   ·   Wolves slain: ${q.stats.wolvesSlain}`, VIEW_W / 2, 360);
    ctx.fillText(`Medals: ${[...q.medals].join(', ') || 'none yet'}   ·   Score: ${q.score()}`, VIEW_W / 2, 392);
    ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Press R to play again', VIEW_W / 2, 460);
  }
}
