// Character creation, updating, and rendering

import {
  DIR_RIGHT, DIR_LEFT, DIR_UP, DIR_DOWN,
  DRAW_W, DRAW_H, GROUND_Y, W, CFG,
} from "./config.js";
import { drawSprite } from "./sprites.js";
import { drawLabel, drawSpeechBubble, drawFlexBadge } from "./drawing.js";
import { updateEntity, createEntity } from "./behavior.js";
import { getFurnitureSeats, isSeatFree, reserveSeat, clearSeatReservations } from "./furniture.js";

// Seat positions: use furniture seats if available, otherwise semicircle.
// Checks reservations so two entities don't get the same seat.
function getSeatPosition(index, eid) {
  var seats = getFurnitureSeats();
  if (seats.length > 0) {
    // Try the preferred seat first
    var preferred = index % seats.length;
    if (isSeatFree(preferred, eid)) {
      var seat = seats[preferred];
      return { x: seat.x - DRAW_W / 2, y: seat.y - DRAW_H / 2, sitDirection: seat.sitDirection, seatIdx: preferred };
    }
    // Preferred taken - find any free seat
    for (var i = 0; i < seats.length; i++) {
      if (isSeatFree(i, eid)) {
        var s = seats[i];
        return { x: s.x - DRAW_W / 2, y: s.y - DRAW_H / 2, sitDirection: s.sitDirection, seatIdx: i };
      }
    }
    // All seats taken - fall through to semicircle
  }
  // Fallback: spread evenly across the ground line
  var maxSlots = 12;
  var slot = index % maxSlots;
  var x = DRAW_W + (W - DRAW_W * 3) * (slot / (maxSlots - 1));
  var y = GROUND_Y - DRAW_H;
  return { x: x, y: y, sitDirection: null, seatIdx: -1 };
}

// Recalculate seat positions for all characters (called when furniture changes)
export function reassignSeats(characters) {
  clearSeatReservations();
  for (var key in characters) {
    var ch = characters[key];
    var seat = getSeatPosition(ch.position, ch._eid);
    ch.homeSeat = { x: seat.x, y: seat.y };
    ch.seatDirection = seat.sitDirection;
    if (seat.seatIdx >= 0) reserveSeat(seat.seatIdx, ch._eid);
    if (ch.state === "sitting") {
      ch.targetX = seat.x;
      ch.targetY = seat.y;
      ch.state = "walking";
    }
  }
}

export function createCharacter(data) {
  var eid = "ch:" + data.twitchUser;
  var seat = getSeatPosition(data.position, eid);
  if (seat.seatIdx >= 0) reserveSeat(seat.seatIdx, eid);
  var interval = CFG.wanderIntervalMs || 15000;
  var entity = createEntity(eid, {
    spriteUrl: data.spriteUrl,
    displayName: data.displayName || data.handle,
    x: -DRAW_W,
    y: seat.y,
    targetX: seat.x,
    targetY: seat.y,
    wanderTimer: Math.random() * interval,
  });
  entity.twitchUser = data.twitchUser;
  entity.handle = data.handle;
  entity.position = data.position;
  entity.homeSeat = { x: seat.x, y: seat.y };
  entity.seatDirection = seat.sitDirection;
  entity.chatText = null;
  entity.chatTimer = 0;
  entity.flexTier = null;
  entity.flexLevel = 1;
  entity.flexTimer = 0;
  return entity;
}

var CHAT_DURATION = 6000; // ms to show speech bubble
var FLEX_DURATION = 4000; // ms to show flex badge

export function handleChat(characters, twitchUser, message) {
  var ch = characters[twitchUser];
  if (!ch) return;
  ch.chatText = message;
  ch.chatTimer = CHAT_DURATION;

  // If message @mentions another character in the scene, face them
  var mention = message.match(/@(\S+)/);
  if (mention) {
    var name = mention[1].toLowerCase().replace(/,|!|\?/g, "");
    for (var key in characters) {
      var other = characters[key];
      if (other === ch) continue;
      var otherName = (other.twitchUser || "").toLowerCase();
      var otherDisplay = (other.displayName || "").toLowerCase();
      if (otherName === name || otherDisplay === name) {
        // Face toward the mentioned character
        var dx = other.x - ch.x;
        var dy = other.y - ch.y;
        if (Math.abs(dx) > Math.abs(dy)) {
          ch.facing = dx > 0 ? DIR_RIGHT : DIR_LEFT;
        } else {
          ch.facing = dy > 0 ? DIR_DOWN : DIR_UP;
        }
        break;
      }
    }
  }
}

export function handleFlex(characters, twitchUser, guildTier, level) {
  var ch = characters[twitchUser];
  if (!ch) return;
  ch.flexTier = guildTier;
  ch.flexLevel = level;
  ch.flexTimer = FLEX_DURATION;
}

export function updateCharacters(characters, dt) {
  for (var key in characters) {
    var ch = characters[key];
    updateEntity(ch, dt);
    if (ch.chatTimer > 0) ch.chatTimer -= dt;
    if (ch.flexTimer > 0) ch.flexTimer -= dt;
  }
}

export function renderCharacters(ctx, characters) {
  var sorted = Object.values(characters).sort(function (a, b) {
    return a.y - b.y;
  });

  for (var i = 0; i < sorted.length; i++) {
    var ch = sorted[i];
    var drawY = ch.y + (ch.bobOffset || 0);

    if (ch.spriteImg) {
      drawSprite(ctx, ch.spriteImg, ch.x, drawY, ch.facing, ch.frame);
    }

    if (CFG.showLabels) {
      drawLabel(ctx, ch.displayName || ch.handle, ch.x + DRAW_W / 2, ch.y - 8);
    }

    if (ch.chatText && ch.chatTimer > 0) {
      var alpha = ch.chatTimer < 1000 ? ch.chatTimer / 1000 : 1;
      var bubbleY = CFG.showLabels ? ch.y - 22 : ch.y - 8;
      drawSpeechBubble(ctx, ch.chatText, ch.x + DRAW_W / 2, bubbleY, alpha);
    }

    if (ch.flexTier && ch.flexTimer > 0) {
      var flexAlpha = ch.flexTimer < 800 ? ch.flexTimer / 800 : 1;
      var flexY = ch.y - (CFG.showLabels ? 75 : 58);
      drawFlexBadge(ctx, ch.flexTier, ch.flexLevel, ch.x + DRAW_W / 2, flexY, flexAlpha);
    }
  }
}
