// NPC creation, updating, and rendering - managed pool

import {
  DIR_LEFT, DIR_RIGHT,
  DRAW_W, DRAW_H, GROUND_Y, W, CFG,
} from "./config.js";
import { drawSprite } from "./sprites.js";
import { drawLabel } from "./drawing.js";
import { updateEntity, createEntity, defaultWalkSpeed } from "./behavior.js";
import { releaseSeat } from "./furniture.js";

var npcIdCounter = 0;

export function createNpc(data, direction) {
  var startX = direction === "left-to-right" ? -DRAW_W : W + DRAW_W;
  var restX = DRAW_W + Math.random() * Math.max(1, W - DRAW_W * 3);
  var y = GROUND_Y - DRAW_H / 2 + Math.random() * 30 - 15;

  return createEntity("npc:" + (++npcIdCounter), {
    spriteUrl: data.spriteUrl,
    displayName: data.displayName || data.handle,
    x: startX,
    y: y,
    targetX: restX,
    targetY: y,
    facing: direction === "left-to-right" ? DIR_RIGHT : DIR_LEFT,
    animSpeed: 200,
    walkSpeed: defaultWalkSpeed() * (1 + Math.random() * 0.3),
  });
}

// Called from SSE when a new NPC event arrives.
// Manages the pool: add if below target, replace oldest with a chance roll, or ignore.
export function handleNpcArrival(npcs, data) {
  var target = CFG.npcCount || 3;
  var chance = CFG.npcReplaceChance || 30;
  var incoming = data.character;

  // Skip if this NPC is already on screen (by sprite URL)
  for (var d = 0; d < npcs.length; d++) {
    if (npcs[d].spriteUrl === incoming.spriteUrl && npcs[d].state !== "leaving") return;
  }

  // Count active NPCs (not leaving)
  var active = 0;
  for (var i = 0; i < npcs.length; i++) {
    if (npcs[i].state !== "leaving") active++;
  }

  if (active < target) {
    // Below target - add the NPC
    npcs.push(createNpc(incoming, data.direction || "left-to-right"));
  } else if (Math.random() * 100 < chance) {
    // At target - roll replace chance, dismiss oldest active and add new
    for (var j = 0; j < npcs.length; j++) {
      if (npcs[j].state !== "leaving") {
        dismissNpc(npcs[j]);
        break;
      }
    }
    npcs.push(createNpc(incoming, data.direction || "left-to-right"));
  }
  // Otherwise: ignore this NPC event
}

// Send an NPC walking off-screen
function dismissNpc(npc) {
  releaseSeat(npc._eid);
  npc.state = "leaving";
  // Walk toward the nearest edge
  npc.targetX = npc.x < W / 2 ? -DRAW_W * 2 : W + DRAW_W * 2;
  npc.targetY = npc.y;
}

// Dismiss any on-screen NPC whose spriteUrl matches (called when blocked)
export function dismissNpcBySpriteUrl(npcs, spriteUrl) {
  for (var i = 0; i < npcs.length; i++) {
    if (npcs[i].spriteUrl === spriteUrl && npcs[i].state !== "leaving") {
      dismissNpc(npcs[i]);
    }
  }
}

export function updateNpcs(npcs, dt) {
  for (var i = npcs.length - 1; i >= 0; i--) {
    var npc = npcs[i];

    if (npc.state === "leaving") {
      // Walk toward exit
      var dx = npc.targetX - npc.x;
      var speed = npc.walkSpeed * 1.5;
      if (Math.abs(dx) < speed * 2) {
        // Off-screen - remove
        releaseSeat(npc._eid);
        npcs.splice(i, 1);
        continue;
      }
      npc.x += (dx > 0 ? 1 : -1) * speed;
      npc.facing = dx > 0 ? DIR_RIGHT : DIR_LEFT;
      npc.frameTimer += dt;
      if (npc.frameTimer >= npc.animSpeed) {
        npc.frameTimer -= npc.animSpeed;
        npc.frame = (npc.frame + 1) % 3;
      }
    } else {
      updateEntity(npc, dt);
    }
  }
}

export function renderNpcs(ctx, npcs) {
  for (var j = 0; j < npcs.length; j++) {
    var npc = npcs[j];
    var npcDrawY = npc.y + (npc.bobOffset || 0);
    if (npc.spriteImg) {
      drawSprite(ctx, npc.spriteImg, npc.x, npcDrawY, npc.facing, npc.frame);
    } else {
      ctx.fillStyle = "#6b7280";
      ctx.fillRect(npc.x + 10, npcDrawY + 10, DRAW_W - 20, DRAW_H - 10);
    }
    if (CFG.showLabels) {
      drawLabel(ctx, npc.displayName || "Traveler", npc.x + DRAW_W / 2, npc.y - 8);
    }
  }
}
