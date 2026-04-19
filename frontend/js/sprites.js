// Sprite loading, caching, and drawing

import { FRAME_W, FRAME_H, SPRITE_COLS, DRAW_W, DRAW_H } from "./config.js";

var spriteCache = {};

export function loadSprite(url, cb) {
  if (spriteCache[url]) {
    cb(spriteCache[url]);
    return;
  }
  var img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = function () {
    spriteCache[url] = img;
    cb(img);
  };
  img.onerror = function () {
    cb(null);
  };
  img.src = url;
}

export function getCachedSprite(url) {
  return spriteCache[url] || null;
}

export function drawSprite(ctx, img, x, y, row, frame) {
  if (!img) return;
  var sx = (frame % SPRITE_COLS) * FRAME_W;
  var sy = row * FRAME_H;
  ctx.drawImage(img, sx, sy, FRAME_W, FRAME_H, x, y, DRAW_W, DRAW_H);
}
