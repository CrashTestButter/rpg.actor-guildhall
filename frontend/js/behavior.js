// Shared movement, wandering, and idle behavior for characters and NPCs

import {
  DIR_DOWN, DIR_LEFT, DIR_RIGHT,
  DRAW_W, DRAW_H, SPRITE_COLS, GROUND_Y, W, CFG,
} from "./config.js";
import { loadSprite } from "./sprites.js";
import { getFurnitureSeats, isSeatFree, reserveSeat, releaseSeat } from "./furniture.js";

// Movement / idle constants
var ARRIVE_THRESHOLD_MULT = 2;    // stop walking when distance < walkSpeed * this
var ATTRACT_THRESHOLD_MULT = 3;   // seat attraction kicks in when distance > walkSpeed * this
var WANDER_Y_OFFSET = 100;        // how far above GROUND_Y the wander band starts (px)
var WANDER_Y_RANGE = 120;         // vertical size of the wander band (px)
var BOB_SPEED = 0.002;            // idle bob oscillation speed (radians per ms)
var BOB_AMPLITUDE = 2;            // idle bob peak offset (px)

// Base walkSpeed resolved from CFG, never NaN.
export function defaultWalkSpeed() {
  var v = CFG.walkSpeed;
  return Number.isFinite(v) ? v : 0.5;
}

// Shared entity shape for characters and NPCs. Caller provides eid + overrides;
// anything not set here gets module-specific extras spread on top.
export function createEntity(eid, props) {
  return {
    _eid: eid,
    spriteUrl: props.spriteUrl || null,
    spriteImg: null,
    displayName: props.displayName || null,
    x: props.x,
    y: props.y,
    targetX: props.targetX != null ? props.targetX : props.x,
    targetY: props.targetY != null ? props.targetY : props.y,
    facing: props.facing != null ? props.facing : DIR_RIGHT,
    state: props.state || "walking",
    frame: 0,
    frameTimer: 0,
    animSpeed: props.animSpeed != null ? props.animSpeed : 180,
    walkSpeed: Number.isFinite(props.walkSpeed) ? props.walkSpeed : defaultWalkSpeed(),
    bobOffset: 0,
    bobTimer: Math.random() * Math.PI * 2,
    wanderTimer: props.wanderTimer != null ? props.wanderTimer : 0,
  };
}

// Move entity toward its target. Returns true on arrival.
export function moveToward(entity, dt) {
  // Guard: a non-finite walkSpeed would NaN out entity.x/y and freeze rendering silently.
  if (!Number.isFinite(entity.walkSpeed)) entity.walkSpeed = defaultWalkSpeed();

  var dx = entity.targetX - entity.x;
  var dy = entity.targetY - entity.y;
  var dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < entity.walkSpeed * ARRIVE_THRESHOLD_MULT) {
    entity.x = entity.targetX;
    entity.y = entity.targetY;
    return true;
  }

  entity.x += (dx / dist) * entity.walkSpeed;
  entity.y += (dy / dist) * entity.walkSpeed;
  entity.facing = dx > 0 ? DIR_RIGHT : DIR_LEFT;

  entity.frameTimer += dt;
  if (entity.frameTimer >= entity.animSpeed) {
    entity.frameTimer -= entity.animSpeed;
    entity.frame = (entity.frame + 1) % SPRITE_COLS;
  }

  return false;
}

// Pick a random wander destination across the scene
export function pickWanderTarget(entity) {
  entity.targetX = DRAW_W + Math.random() * Math.max(1, W - DRAW_W * 3);
  entity.targetY = GROUND_Y - WANDER_Y_OFFSET + Math.random() * WANDER_Y_RANGE;
}

// Pick a random free furniture seat as the target
function pickSeatTarget(entity) {
  var seats = getFurnitureSeats();
  if (seats.length === 0) return false;
  var free = [];
  for (var i = 0; i < seats.length; i++) {
    if (isSeatFree(i, entity._eid)) free.push(i);
  }
  if (free.length === 0) return false;
  var idx = free[Math.floor(Math.random() * free.length)];
  var seat = seats[idx];
  entity.targetX = seat.x - DRAW_W / 2;
  entity.targetY = seat.y - DRAW_H / 2;
  entity.seatDirection = seat.sitDirection;
  reserveSeat(idx, entity._eid);
  return true;
}

// Check if entity is near a seat and should snap to it
function attractToNearbySeat(entity) {
  var seats = getFurnitureSeats();
  var cx = entity.x + DRAW_W / 2;
  var cy = entity.y + DRAW_H / 2;

  for (var i = 0; i < seats.length; i++) {
    if (!isSeatFree(i, entity._eid)) continue;
    var s = seats[i];
    var dx = cx - s.x;
    var dy = cy - s.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (!s.isExplicit && dist < s.radius && dist > entity.walkSpeed * ATTRACT_THRESHOLD_MULT) {
      // Within attraction range but not already on top - walk to the seat
      entity.targetX = s.x - DRAW_W / 2;
      entity.targetY = s.y - DRAW_H / 2;
      entity.seatDirection = s.sitDirection;
      reserveSeat(i, entity._eid);
      entity.state = "walking";
      return true;
    }
  }
  return false;
}

// Sit down: snap to a nearby free seat, or sit in place.
function sitDown(entity) {
  if (attractToNearbySeat(entity)) return;
  entity.state = "sitting";
  entity.facing = entity.seatDirection != null ? entity.seatDirection : DIR_DOWN;
  entity.frame = 1;
  entity.wanderTimer = 0;
  entity.bobOffset = 0;
}

// Run the shared state machine: walking → sitting → wandering → sitting (loop)
// All modes: if furniture seats exist, entities periodically move to a random seat.
// Wander/mingle: entities roam freely between movements.
export function updateEntity(entity, dt) {
  if (entity.state === "walking") {
    if (moveToward(entity, dt)) {
      sitDown(entity);
    }
  } else if (entity.state === "sitting") {
    // Idle bob
    entity.bobTimer += dt * BOB_SPEED;
    entity.bobOffset = Math.sin(entity.bobTimer) * BOB_AMPLITUDE;

    // Only move in wander/mingle modes - sit means stay put
    if (CFG.behavior === "wander" || CFG.behavior === "mingle") {
      entity.wanderTimer += dt;
      var threshold = (CFG.wanderIntervalMs || 15000) * (0.7 + Math.random() * 0.6);
      if (entity.wanderTimer >= threshold) {
        entity.wanderTimer = 0;
        entity.bobOffset = 0;
        releaseSeat(entity._eid);
        entity.state = "wandering";
        pickWanderTarget(entity);
      }
    }
  } else if (entity.state === "wandering") {
    if (moveToward(entity, dt)) {
      if (CFG.behavior === "mingle") {
        pickWanderTarget(entity);
      } else if (pickSeatTarget(entity)) {
        // Found a free seat - walk to it
        entity.state = "walking";
      } else {
        // No free seat - sit wherever we stopped
        sitDown(entity);
      }
    }
  }

  // Lazy-load sprite
  if (entity.spriteUrl && !entity.spriteImg) {
    loadSprite(entity.spriteUrl, function (img) {
      entity.spriteImg = img;
    });
  }
}
