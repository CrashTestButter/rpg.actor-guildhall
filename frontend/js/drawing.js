// Shared drawing utilities

// Draw a pixel-art flag banner centered at (cx, cy).
// opts: { size, color, textColor, subText, subColor, subSize }
// Shape: rectangle with outward chevron points on left and right ends.
export function drawBanner(ctx, cx, cy, text, opts) {
  opts = opts || {};
  var sz = opts.size || 44;
  var bgColor = opts.color || "#993322";
  var textColor = opts.textColor || "#ffffff";
  var subText = opts.subText || null;
  var subSz = opts.subSize || Math.round(sz * 0.52);
  var subColor = opts.subColor || "rgba(255,255,255,0.75)";

  ctx.save();
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";

  // Measure widest line to set banner width
  ctx.font = "bold " + sz + "px monospace";
  var mainW = ctx.measureText(text).width;
  var subW = 0;
  if (subText) {
    ctx.font = "bold " + subSz + "px monospace";
    subW = ctx.measureText(subText).width;
  }

  var padX = Math.round(sz * 0.65);
  var padY = Math.round(sz * 0.38);
  var lineGap = subText ? Math.round(sz * 0.18) : 0;
  var contentH = sz + (subText ? lineGap + subSz : 0);
  var bw = Math.max(mainW, subW) + padX * 2;
  var bh = contentH + padY * 2;
  var point = Math.round(bh * 0.38); // chevron depth

  var bx = cx - bw / 2;
  var by = cy - bh / 2;

  // Build the banner polygon (chevrons on both ends)
  function path(x, y, w, h, pt) {
    var hy = y + h / 2;
    ctx.beginPath();
    ctx.moveTo(x - pt, hy);
    ctx.lineTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w + pt, hy);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
  }

  // Hard pixel shadow (offset, no blur)
  ctx.fillStyle = "rgba(0,0,0,0.72)";
  path(bx + 5, by + 6, bw, bh, point);
  ctx.fill();

  // Dark outline (draw slightly enlarged shape)
  ctx.fillStyle = "#000000";
  path(bx - 2, by - 2, bw + 4, bh + 4, point + 2);
  ctx.fill();

  // Main body
  ctx.fillStyle = bgColor;
  path(bx, by, bw, bh, point);
  ctx.fill();

  // Top highlight strip (pixel-art shading: brighter slice at top ~25%)
  ctx.save();
  path(bx, by, bw, bh, point);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(bx - point, by, bw + point * 2, Math.round(bh * 0.28));
  // Inner border line
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 2;
  path(bx + 5, by + 5, bw - 10, bh - 10, Math.round(point * 0.65));
  ctx.stroke();
  ctx.restore();

  // Pixel "rivet" squares at chevron tips
  var hy = cy;
  ctx.fillStyle = "#000000";
  ctx.fillRect(bx - point - 2, hy - 3, 5, 6);
  ctx.fillRect(bx + bw + point - 3, hy - 3, 5, 6);
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillRect(bx - point - 1, hy - 2, 3, 4);
  ctx.fillRect(bx + bw + point - 2, hy - 2, 3, 4);

  // Main text
  ctx.font = "bold " + sz + "px monospace";
  ctx.fillStyle = textColor;
  var textCy = subText ? cy - (lineGap + subSz) / 2 : cy;
  ctx.fillText(text, cx, textCy);

  // Sub text
  if (subText) {
    ctx.font = "bold " + subSz + "px monospace";
    ctx.fillStyle = subColor;
    ctx.fillText(subText, cx, textCy + sz * 0.6 + lineGap + subSz * 0.5);
  }

  ctx.restore();
}

export function drawLabel(ctx, text, x, y) {
  ctx.save();
  ctx.font = "bold 16px monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  var tw = ctx.measureText(text).width;
  ctx.fillRect(x - tw / 2 - 4, y - 14, tw + 8, 20);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawSpeechBubble(ctx, text, x, y, alpha) {
  if (!text || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "center";

  // Word-wrap to ~20 chars per line
  var maxChars = 24;
  var words = text.split(" ");
  var lines = [];
  var line = "";
  for (var i = 0; i < words.length; i++) {
    var test = line ? line + " " + words[i] : words[i];
    if (test.length > maxChars && line) {
      lines.push(line);
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  if (lines.length > 3) lines = lines.slice(0, 3);

  var lineH = 16;
  var padX = 8;
  var padY = 6;
  var maxW = 0;
  for (var j = 0; j < lines.length; j++) {
    var tw = ctx.measureText(lines[j]).width;
    if (tw > maxW) maxW = tw;
  }
  var bw = maxW + padX * 2;
  var bh = lines.length * lineH + padY * 2;
  var bx = x - bw / 2;
  var by = y - bh - 6;

  // Bubble background
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  var r = 6;
  ctx.moveTo(bx + r, by);
  ctx.lineTo(bx + bw - r, by);
  ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
  ctx.lineTo(bx + bw, by + bh - r);
  ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
  // Tail
  ctx.lineTo(x + 6, by + bh);
  ctx.lineTo(x, by + bh + 6);
  ctx.lineTo(x - 4, by + bh);
  ctx.lineTo(bx + r, by + bh);
  ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
  ctx.lineTo(bx, by + r);
  ctx.quadraticCurveTo(bx, by, bx + r, by);
  ctx.closePath();
  ctx.fill();

  // Border
  ctx.strokeStyle = "rgba(0,0,0,0.3)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Text
  ctx.fillStyle = "#333333";
  for (var k = 0; k < lines.length; k++) {
    ctx.fillText(lines[k], x, by + padY + lineH * (k + 0.8));
  }
  ctx.restore();
}

// Guild tier banner colors
var TIER_COLORS = {
  G: "#6b7280",  // iron gray
  D: "#b45309",  // bronze
  C: "#607d8b",  // silver
  B: "#d97706",  // gold
  A: "#7c5cbf",  // amethyst (guildhall accent)
  S: "#dc2626",  // crimson
};

// Draws a guild tier flex banner above a character.
// x, y = center point; alpha = 0–1 fade
export function drawFlexBadge(ctx, tier, level, x, y, alpha) {
  if (alpha <= 0) return;
  var color = TIER_COLORS[tier] || "#6b7280";
  ctx.save();
  ctx.globalAlpha = alpha;
  drawBanner(ctx, x, y, tier + "-TIER", {
    size: 18,
    color: color,
    subText: "LV. " + level,
    subSize: 13,
  });
  ctx.restore();
}

export function drawHpBar(ctx, x, y, w, h, hp, maxHp) {
  var pct = maxHp > 0 ? hp / maxHp : 0;
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = "#333";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = pct > 0.5 ? "#4caf50" : pct > 0.2 ? "#f39c12" : "#e74c3c";
  ctx.fillRect(x, y, Math.floor(w * pct), h);
}
