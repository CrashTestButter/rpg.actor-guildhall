// SSE connection and event handling

import { CFG, W, DRAW_W, DIR_DOWN, DIR_LEFT, applyConfig } from "./config.js";
import { defaultWalkSpeed } from "./behavior.js";
import { createCharacter, reassignSeats, handleChat, handleFlex } from "./character.js";
import { handleNpcArrival, dismissNpcBySpriteUrl } from "./npc.js";
import { startBattle, isBattleActive } from "./battle.js";
import { applyFurniture, clearSeatReservations, releaseSeat } from "./furniture.js";
import { startGatherPreview, addFighter, endGather } from "./gather.js";

export function connectSSE(scene) {
  var url = CFG.apiBase + "/api/scene/" + CFG.channel + "/stream";
  var es = new EventSource(url);

  es.addEventListener("sync", function (e) {
    var data = JSON.parse(e.data);
    scene.characters = {};
    clearSeatReservations();
    if (data.layers) {
      scene.layers = data.layers;
    }
    if (data.furniture) {
      applyFurniture(data.furniture);
    }
    if (data.characters) {
      for (var i = 0; i < data.characters.length; i++) {
        var ch = data.characters[i];
        var c = createCharacter(ch);
        c.x = c.targetX;
        c.y = c.targetY;
        c.state = "sitting";
        c.facing = c.seatDirection != null ? c.seatDirection : DIR_DOWN;
        c.frame = 1;
        scene.characters[ch.twitchUser] = c;
      }
    }
  });

  es.addEventListener("join", function (e) {
    var data = JSON.parse(e.data);
    var ch = data.character;
    if (ch) {
      var c = createCharacter(ch);
      if (Math.random() > 0.5) {
        c.x = W + DRAW_W;
        c.facing = DIR_LEFT;
      }
      scene.characters[ch.twitchUser] = c;
    }
  });

  es.addEventListener("leave", function (e) {
    var data = JSON.parse(e.data);
    var ch = data.character;
    if (ch && scene.characters[ch.twitchUser]) {
      releaseSeat("ch:" + ch.twitchUser);
      delete scene.characters[ch.twitchUser];
    }
  });

  es.addEventListener("npc", function (e) {
    var data = JSON.parse(e.data);
    if (data.character) {
      handleNpcArrival(scene.npcs, data);
    }
  });

  es.addEventListener("encounter_preview", function (e) {
    var data = JSON.parse(e.data);
    var monsters = data.monsters || (data.monster ? [data.monster] : []);
    startGatherPreview(monsters, data.gatherMs, data.gatherEndsAt);
  });

  es.addEventListener("fight_join", function (e) {
    var data = JSON.parse(e.data);
    addFighter(data.twitchUser, data.displayName, data.spriteUrl);
  });

  es.addEventListener("encounter_cancelled", function () {
    endGather();
  });

  es.addEventListener("encounter", function (e) {
    var data = JSON.parse(e.data);
    endGather();
    var monstersData = data.monsters || (data.monster ? [data.monster] : null);
    if (monstersData && monstersData.length > 0 && !isBattleActive()) {
      startBattle(monstersData, data.party);
    }
  });

  es.addEventListener("furniture", function (e) {
    var data = JSON.parse(e.data);
    if (data.furniture) {
      applyFurniture(data.furniture);
      reassignSeats(scene.characters);
    }
  });

  es.addEventListener("layer", function (e) {
    var data = JSON.parse(e.data);
    if (data.layers) {
      scene.layers = data.layers;
    }
  });

  es.addEventListener("npc_clear", function () {
    for (var i = 0; i < scene.npcs.length; i++) {
      releaseSeat(scene.npcs[i]._eid);
    }
    scene.npcs.length = 0;
  });

  es.addEventListener("npc_dismiss", function (e) {
    var data = JSON.parse(e.data);
    if (data.spriteUrl) {
      dismissNpcBySpriteUrl(scene.npcs, data.spriteUrl);
    }
  });

  es.addEventListener("chat", function (e) {
    var data = JSON.parse(e.data);
    if (data.twitchUser && data.message) {
      handleChat(scene.characters, data.twitchUser, data.message);
    }
  });

  es.addEventListener("flex", function (e) {
    var data = JSON.parse(e.data);
    if (data.twitchUser && data.guildTier) {
      handleFlex(scene.characters, data.twitchUser, data.guildTier, data.level || 1);
    }
  });

  es.addEventListener("config", function (e) {
    var data = JSON.parse(e.data);
    if (data.config) {
      applyConfig(data.config);
      if (data.config.walk_speed != null) {
        var base = defaultWalkSpeed();
        for (var key in scene.characters) {
          scene.characters[key].walkSpeed = base;
        }
        for (var i = 0; i < scene.npcs.length; i++) {
          scene.npcs[i].walkSpeed = base * (1 + Math.random() * 0.3);
        }
      }
    }
  });

  es.onerror = function () {
    console.log("[sse] connection error, will retry...");
  };
}
