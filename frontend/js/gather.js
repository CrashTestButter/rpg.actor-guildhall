// Gather phase - monster preview overlay before a battle starts

import { W, H } from "./config.js";
import { getCachedSprite, loadSprite } from "./sprites.js";

var gatherState = null;
// gatherState = { monsters, monster (first), gatherMs, gatherEndsAt, fighters: [] }
// fighter = { twitchUser, displayName, spriteUrl }

var monsterImgCache = {};

// Returns the best available sprite URL from the monster data.
// Prefers sheet → battle → dungeon. Falls back to null.
function getMonsterSpriteUrl(monster) {
  if (!monster || !monster._apiBase) return null;
  var sprites = monster.sprites || {};
  var path = sprites.sheet || sprites.battle || sprites.dungeon;
  if (!path) return null;
  return monster._apiBase + path;
}

export function isGatherActive() {
  return gatherState !== null;
}

export function startGatherPreview(monsters, gatherMs, gatherEndsAt) {
  var monster = monsters && monsters.length > 0 ? monsters[0] : null;
  gatherState = {
    monsters: monsters || [],
    monster: monster,
    gatherMs: gatherMs,
    gatherEndsAt: gatherEndsAt,
    fighters: [],
  };
  // Pre-load first monster sprite (no crossOrigin - tainting the canvas is fine for OBS overlay)
  var spriteUrl = getMonsterSpriteUrl(monster);
  if (spriteUrl && !monsterImgCache[spriteUrl]) {
    var img = new Image();
    img.onload = function() { monsterImgCache[spriteUrl] = img; };
    img.onerror = function() { monsterImgCache[spriteUrl] = null; };
    img.src = spriteUrl;
    monsterImgCache[spriteUrl] = img; // track in-progress to avoid double-load
  }
}

export function addFighter(twitchUser, displayName, spriteUrl) {
  if (!gatherState) return;
  // Pre-load fighter sprite
  if (spriteUrl && !getCachedSprite(spriteUrl)) {
    loadSprite(spriteUrl, function() {});
  }
  gatherState.fighters.push({ twitchUser: twitchUser, displayName: displayName, spriteUrl: spriteUrl });
}

export function endGather() {
  gatherState = null;
}

export function updateGather(dt) {
  // Nothing to tick - time remaining is calculated live from gatherEndsAt
}

export function renderGather(ctx) {
  if (!gatherState) return;

  var monsters = gatherState.monsters;
  var monster = gatherState.monster;
  var now = Date.now();
  var remaining = Math.max(0, gatherState.gatherEndsAt - now);
  var progress = gatherState.gatherMs > 0 ? remaining / gatherState.gatherMs : 0;

  // Full-screen dim overlay
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(0, 0, W, H);

  // Card dimensions
  var cardW = 700;
  var cardH = 380;
  var cardX = (W - cardW) / 2;
  var cardY = (H - cardH) / 2;
  var radius = 12;

  // Card background
  ctx.fillStyle = "#1a1a2e";
  _roundRect(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.fill();

  // Card border
  ctx.strokeStyle = "#7c5cbf";
  ctx.lineWidth = 2;
  _roundRect(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.stroke();

  // Title
  ctx.fillStyle = "#7c5cbf";
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("\u2694 INCOMING ENCOUNTER", W / 2, cardY + 38);

  // Monster name (all monsters joined)
  var monsterName = monsters.length > 0 ? monsters.map(function(m) { return m.name; }).join(" & ") : "Unknown Monster";
  if (monsterName.length > 40) monsterName = monsterName.substring(0, 37) + "...";
  ctx.fillStyle = "#e0e0f0";
  ctx.font = "bold 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(monsterName, W / 2, cardY + 80);

  // Monster sprite (left side of card)
  var spriteX = cardX + 24;
  var spriteY = cardY + 90;
  var spriteSize = 96;

  var monsterUrl = getMonsterSpriteUrl(monster);
  var mImg = monsterUrl ? monsterImgCache[monsterUrl] : null;
  if (mImg && mImg.complete && mImg.naturalWidth > 0) {
    ctx.drawImage(mImg, 0, 0, mImg.naturalWidth, mImg.naturalHeight, spriteX, spriteY, spriteSize, spriteSize);
  } else {
    ctx.fillStyle = "#333355";
    ctx.fillRect(spriteX, spriteY, spriteSize, spriteSize);
    ctx.fillStyle = "#7c5cbf";
    ctx.font = "32px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("?", spriteX + spriteSize / 2, spriteY + spriteSize / 2 + 12);
  }

  // Difficulty Rating (right of sprite)
  var drX = cardX + 140;
  var drY = cardY + 108;
  ctx.textAlign = "left";
  ctx.fillStyle = "#8888aa";
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText("DIFFICULTY", drX, drY);
  if (monsters.length > 1) {
    var drText = "DR " + monsters.map(function(m) { return m.dr || "?"; }).join(" / ");
    ctx.fillStyle = _drColor(monster && monster.dr ? monster.dr : 0);
    ctx.font = "bold 28px system-ui, sans-serif";
    ctx.fillText(drText, drX, drY + 36);
  } else {
    var dr = (monster && monster.dr) ? monster.dr : null;
    if (dr !== null) {
      ctx.fillStyle = _drColor(dr);
      ctx.font = "bold 40px system-ui, sans-serif";
      ctx.fillText("DR " + dr, drX, drY + 44);
    } else {
      ctx.fillStyle = "#8888aa";
      ctx.font = "bold 40px system-ui, sans-serif";
      ctx.fillText("DR ?", drX, drY + 44);
    }
  }

  // "Type !fight to join!" instruction
  ctx.fillStyle = "#e0e0f0";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Type  !fight  to join!", W / 2, cardY + 216);

  // Fighter avatars
  var fighters = gatherState.fighters;
  var maxFighters = 8;
  var avatarSize = 32;
  var avatarGap = 6;
  var shown = Math.min(fighters.length, maxFighters);
  var avatarRowW = shown * (avatarSize + avatarGap) - (shown > 0 ? avatarGap : 0);
  var avatarStartX = W / 2 - avatarRowW / 2;
  var avatarY = cardY + 240;

  if (shown > 0) {
    ctx.fillStyle = "#8888aa";
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(fighters.length + " fighter" + (fighters.length !== 1 ? "s" : "") + " ready", W / 2, avatarY - 8);
  }

  for (var fi = 0; fi < shown; fi++) {
    var fighter = fighters[fi];
    var ax = avatarStartX + fi * (avatarSize + avatarGap);
    var ay = avatarY;

    if (fighter.spriteUrl) {
      var sImg = getCachedSprite(fighter.spriteUrl);
      if (sImg) {
        // Draw the idle down-facing frame (col 1, row 0) at 32x32
        var frameW = 48, frameH = 48;
        ctx.drawImage(sImg, frameW, 0, frameW, frameH, ax, ay, avatarSize, avatarSize);
      } else {
        _drawAvatarPlaceholder(ctx, ax, ay, avatarSize);
      }
    } else {
      _drawAvatarPlaceholder(ctx, ax, ay, avatarSize);
    }
  }

  // Countdown bar
  var barH = 8;
  var barMargin = 24;
  var barY = cardY + cardH - 32;
  var barX = cardX + barMargin;
  var barW = cardW - barMargin * 2;

  // Bar track
  ctx.fillStyle = "#333355";
  _roundRect(ctx, barX, barY, barW, barH, 4);
  ctx.fill();

  // Bar fill
  if (progress > 0) {
    ctx.fillStyle = progress > 0.4 ? "#7c5cbf" : "#e74c3c";
    _roundRect(ctx, barX, barY, Math.max(8, barW * progress), barH, 4);
    ctx.fill();
  }

  // Time remaining text
  var secsLeft = Math.ceil(remaining / 1000);
  ctx.fillStyle = "#8888aa";
  ctx.font = "13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(secsLeft + "s", W / 2, barY + barH + 16);
}

function _drColor(dr) {
  if (dr <= 5)  return "#4caf50"; // green  - trivial
  if (dr <= 10) return "#8bc34a"; // lime   - easy
  if (dr <= 15) return "#ffeb3b"; // yellow - moderate
  if (dr <= 20) return "#ff9800"; // orange - hard
  if (dr <= 25) return "#f44336"; // red    - dangerous
  return "#ce93d8";               // purple - legendary
}

function _roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function _drawAvatarPlaceholder(ctx, x, y, size) {
  ctx.fillStyle = "#333355";
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = "#7c5cbf";
  ctx.font = "14px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("?", x + size / 2, y + size / 2 + 5);
}
