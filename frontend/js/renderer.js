// Guildhall Scene Renderer - entry point
// Connects to SSE, renders rpg.actor sprites on a green screen canvas

import { W, H } from "./config.js";
import { renderFurniture, renderFurnitureForLayer } from "./furniture.js";
import { updateCharacters, renderCharacters } from "./character.js";
import { updateNpcs, renderNpcs } from "./npc.js";
import { isBattleActive, updateBattle, renderBattle } from "./battle.js";
import { isGatherActive, updateGather, renderGather } from "./gather.js";
import { connectSSE } from "./sse.js";

var canvas = document.getElementById("scene");
var ctx = canvas.getContext("2d");
canvas.width = W;
canvas.height = H;
ctx.imageSmoothingEnabled = false;

// Scene state - shared with SSE handlers via reference
var scene = {
  characters: {},
  npcs: [],
  layers: [],
};

// Render idle scene
function renderScene(dt) {
  ctx.clearRect(0, 0, W, H);

  var layers = scene.layers;
  if (!layers || layers.length === 0) {
    // Fallback: legacy order when layers haven't loaded yet
    renderFurniture(ctx);
    renderCharacters(ctx, scene.characters);
    renderNpcs(ctx, scene.npcs);
    return;
  }

  // Render in layer stack order
  var sorted = layers.slice().sort(function (a, b) { return a.sort_order - b.sort_order; });
  for (var i = 0; i < sorted.length; i++) {
    var layer = sorted[i];
    if (layer.is_special) {
      renderCharacters(ctx, scene.characters);
      renderNpcs(ctx, scene.npcs);
    } else {
      renderFurnitureForLayer(ctx, layer.id);
    }
  }
}

// Main loop
var lastTime = performance.now();

// Reset lastTime when tab regains visibility so the first frame back has a normal dt
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) lastTime = performance.now();
});

function gameLoop(now) {
  var dt = Math.min(now - lastTime, 100); // cap dt as a second safeguard
  lastTime = now;

  if (isBattleActive()) {
    updateBattle(dt);
    renderBattle(ctx);
  } else if (isGatherActive()) {
    updateCharacters(scene.characters, dt);
    updateNpcs(scene.npcs, dt);
    renderScene(dt);
    updateGather(dt);
    renderGather(ctx);
  } else {
    updateCharacters(scene.characters, dt);
    updateNpcs(scene.npcs, dt);
    renderScene(dt);
  }

  requestAnimationFrame(gameLoop);
}

// Start
connectSSE(scene);
requestAnimationFrame(gameLoop);
