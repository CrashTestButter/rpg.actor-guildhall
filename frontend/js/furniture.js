// Furniture rendering and seat position management

import { W, H, CFG } from "./config.js";

// Campfire spritesheet (11-frame horizontal strip, 640×640 frames)
var campfireImg = new Image();
campfireImg.src = "/assets/campfire.png";
var CAMPFIRE_FRAMES = 11;
var CAMPFIRE_FW = 640;
var CAMPFIRE_FH = 640;
var CAMPFIRE_DRAW_SIZE = 192;
var CAMPFIRE_ANIM_SPEED = 120;

var furnitureItems = [];
var customSpriteCache = {};

// --- Seat reservations ------------------------------------------------------
// Maps seat index (string) → entity ID string. Prevents multiple entities
// from targeting the same seat.
var seatReservations = {};

export function reserveSeat(seatIdx, eid) {
  // Release any previous seat this entity held
  for (var k in seatReservations) {
    if (seatReservations[k] === eid) delete seatReservations[k];
  }
  seatReservations[String(seatIdx)] = eid;
}

export function releaseSeat(eid) {
  for (var k in seatReservations) {
    if (seatReservations[k] === eid) delete seatReservations[k];
  }
}

export function isSeatFree(seatIdx, eid) {
  var holder = seatReservations[String(seatIdx)];
  return !holder || holder === eid;
}

export function clearSeatReservations() {
  seatReservations = {};
}

export function applyFurniture(items) {
  furnitureItems = items || [];
}

export function getFurnitureSeats() {
  var result = [];
  var seatItems = furnitureItems.filter(function (item) { return item.is_seat; });
  for (var i = 0; i < seatItems.length; i++) {
    var item = seatItems[i];
    var cx = item.x * W;
    var cy = item.y * H;
    var s = item.scale || 1;
    var radius = (item.radius || 0.05) * W * s;

    if (item.seats_json) {
      try {
        var slots = JSON.parse(item.seats_json);
        for (var j = 0; j < slots.length; j++) {
          var slot = slots[j];
          result.push({
            x: cx + slot.dx * W * s,
            y: cy + slot.dy * W * s,
            radius: radius,
            sitDirection: slot.dir != null ? slot.dir : (item.sit_direction != null ? item.sit_direction : null),
            isExplicit: true,
          });
        }
        continue;
      } catch (e) { console.warn("[furniture] invalid seats_json for item", item.id, e); }
    }

    // Legacy: single center seat with no explicit slot
    result.push({
      x: cx,
      y: cy,
      radius: radius,
      sitDirection: item.sit_direction != null ? item.sit_direction : null,
      isExplicit: false,
    });
  }
  return result;
}

// --- Built-in furniture drawers ---------------------------------------------

var BUILTIN = {
  stool: function (ctx, x, y, s) {
    ctx.fillStyle = "#8B5E3C";
    ctx.beginPath();
    ctx.arc(x, y, 12 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6B4226";
    ctx.beginPath();
    ctx.arc(x, y, 8 * s, 0, Math.PI * 2);
    ctx.fill();
  },
  bench: function (ctx, x, y, s) {
    var w = 48 * s, h = 18 * s;
    ctx.fillStyle = "#8B5E3C";
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = "#6B4226";
    ctx.fillRect(x - w / 2 + 3 * s, y - h / 2 + 3 * s, w - 6 * s, h - 6 * s);
  },
  barrel: function (ctx, x, y, s) {
    var w = 28 * s, h = 32 * s;
    ctx.fillStyle = "#A0703C";
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = "#5C3A1E";
    ctx.fillRect(x - w / 2, y - h / 2 + 4 * s, w, 3 * s);
    ctx.fillRect(x - w / 2, y + h / 2 - 7 * s, w, 3 * s);
  },
  table: function (ctx, x, y, s) {
    var w = 56 * s, h = 28 * s;
    ctx.fillStyle = "#5C3A1E";
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = "#7A4F2B";
    ctx.fillRect(x - w / 2 + 2 * s, y - h / 2 + 2 * s, w - 4 * s, h - 4 * s);
  },
  torch: function (ctx, x, y, s) {
    ctx.save();
    var grad = ctx.createRadialGradient(x, y - 8 * s, 2 * s, x, y - 8 * s, 16 * s);
    grad.addColorStop(0, "rgba(255,150,50,0.4)");
    grad.addColorStop(1, "rgba(255,100,20,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x - 20 * s, y - 28 * s, 40 * s, 40 * s);
    ctx.fillStyle = "#5C3A1E";
    ctx.fillRect(x - 2 * s, y - 4 * s, 4 * s, 16 * s);
    ctx.fillStyle = "#FF8C00";
    ctx.beginPath();
    ctx.arc(x, y - 8 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },
  banner: function (ctx, x, y, s) {
    ctx.fillStyle = "#5C3A1E";
    ctx.fillRect(x - 2 * s, y - 24 * s, 4 * s, 48 * s);
    ctx.fillStyle = "#7C5CBF";
    ctx.fillRect(x + 2 * s, y - 22 * s, 16 * s, 24 * s);
    ctx.beginPath();
    ctx.moveTo(x + 2 * s, y + 2 * s);
    ctx.lineTo(x + 18 * s, y + 2 * s);
    ctx.lineTo(x + 10 * s, y + 10 * s);
    ctx.closePath();
    ctx.fill();
  },
  campfire: function (ctx, x, y, s) {
    var drawSize = CAMPFIRE_DRAW_SIZE * s;
    var halfSize = drawSize / 2;
    ctx.save();
    var grad = ctx.createRadialGradient(x, y - halfSize * 0.4, 10 * s, x, y - halfSize * 0.4, halfSize * 1.2);
    grad.addColorStop(0, "rgba(255, 150, 50, 0.25)");
    grad.addColorStop(0.5, "rgba(255, 100, 20, 0.08)");
    grad.addColorStop(1, "rgba(255, 50, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x - halfSize * 1.3, y - drawSize, halfSize * 2.6, drawSize * 1.1);
    ctx.restore();
    if (campfireImg.complete && campfireImg.naturalWidth > 0) {
      var frameIdx = Math.floor(performance.now() / CAMPFIRE_ANIM_SPEED) % CAMPFIRE_FRAMES;
      ctx.drawImage(campfireImg, frameIdx * CAMPFIRE_FW, 0, CAMPFIRE_FW, CAMPFIRE_FH,
        x - halfSize, y - drawSize + halfSize * 0.3, drawSize, drawSize);
    }
  },
};

function drawItem(ctx, item) {
  var px = item.x * W;
  var py = item.y * H;
  var s = item.scale || 1;
  var key = item.sprite_key;

  // "builtin:stool" prefix - strip and route to canvas draw function
  if (key.startsWith("builtin:")) key = key.slice(8);

  if (key.startsWith("custom:")) {
    var filename = key.replace("custom:", "");
    var url = "/uploads/" + (item.channel || CFG.channel) + "/" + filename;
    var img = customSpriteCache[url];
    if (!img) {
      img = new Image();
      img.crossOrigin = "anonymous";
      img.src = url;
      customSpriteCache[url] = img;
    }
    if (img.complete && img.naturalWidth > 0) {
      if (item.anim_cols) {
        // Spritesheet animation: cycle columns of a given row
        var cols = item.anim_cols;
        var fw = item.anim_frame_width || Math.floor(img.naturalWidth / cols);
        var fh = item.anim_frame_height || img.naturalHeight;
        var row = item.anim_row || 0;
        var speed = item.anim_speed || 150;
        var frameIdx = Math.floor(performance.now() / speed) % cols;
        var sx = frameIdx * fw;
        var sy = row * fh;
        ctx.drawImage(img, sx, sy, fw, fh, px - fw * s / 2, py - fh * s / 2, fw * s, fh * s);
      } else {
        // Static image or animated GIF (browser animates GIFs automatically)
        var w = img.naturalWidth * s;
        var h = img.naturalHeight * s;
        ctx.drawImage(img, px - w / 2, py - h / 2, w, h);
      }
    }
  } else if (BUILTIN[key]) {
    BUILTIN[key](ctx, px, py, s);
  }
}

// Render all furniture items in a specific layer (used by layer-aware renderer)
export function renderFurnitureForLayer(ctx, layerId) {
  var items = furnitureItems.filter(function (item) {
    return item.layer_id === layerId;
  });
  for (var i = 0; i < items.length; i++) {
    drawItem(ctx, items[i]);
  }
}

// Fallback: render all furniture sorted by z_index (used when no layers are loaded)
export function renderFurniture(ctx) {
  var sorted = furnitureItems.slice().sort(function (a, b) {
    return (a.z_index || 0) - (b.z_index || 0);
  });
  for (var i = 0; i < sorted.length; i++) {
    drawItem(ctx, sorted[i]);
  }
}

// Expose for editor reuse
export { BUILTIN };
