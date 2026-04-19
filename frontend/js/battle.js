// Battle system - encounters with monsters from monster-database

import {
  W, H, DRAW_W, DRAW_H, SPRITE_COLS,
  DIR_LEFT, DIR_RIGHT, GROUND_Y, CFG,
} from "./config.js";
import { loadSprite, getCachedSprite, drawSprite } from "./sprites.js";
import { drawLabel, drawHpBar, drawBanner } from "./drawing.js";

var battle = null; // null = idle mode, object = battle mode

export function isBattleActive() {
  return battle !== null;
}

export function startBattle(monstersData, serverParty) {
  var party = [];

  if (serverParty && serverParty.length > 0) {
    serverParty.forEach(function (p) {
      var r = p.rmmz || {};
      var cachedImg = p.spriteUrl ? getCachedSprite(p.spriteUrl) : null;
      if (p.spriteUrl && !cachedImg) {
        loadSprite(p.spriteUrl, function () {});
      }
      party.push({
        name: p.name,
        spriteUrl: p.spriteUrl,
        spriteImg: cachedImg,
        hp: r.hp || r.maxHp || 50,
        maxHp: r.maxHp || 50,
        mp: r.mp || 0,
        maxMp: r.maxMp || 0,
        atk: r.atk || 10,
        def: r.def || 5,
        agi: r.agi || 5,
        luk: r.luk || 1,
        hit: r.hit || 95,
        eva: r.eva || 5,
        cri: r.cri || 4,
        isMonster: false,
        x: 0, y: 0, homeX: 0, homeY: 0,
        frame: 1, frameTimer: 0, facing: DIR_RIGHT,
        animState: "idle", animTimer: 0,
        shakeTimer: 0, flashTimer: 0,
      });
    });
  }

  // monstersData is always an array now
  if (!Array.isArray(monstersData)) monstersData = [monstersData];
  var count = monstersData.length;
  var announceName = monstersData.map(function(m) { return m.name; }).join(" & ");

  if (party.length === 0) {
    console.log("[battle] Skipping: no party members with RMMZ stats");
    battle = {
      phase: "skip",
      phaseTimer: 0,
      party: [], monsters: [], allFighters: [], turnOrder: [],
      turnIndex: 0, currentAction: null, log: [], floatingTexts: [],
      announceName: announceName,
    };
    return;
  }

  if (party.length > 5) party = party.slice(0, 5);

  // Build monsters array
  var monsterDrawSize = count === 1 ? 256 : count === 2 ? 192 : count <= 3 ? 148 : 120;
  var totalHeight = count * monsterDrawSize + (count - 1) * 20;
  var startY = GROUND_Y - totalHeight;

  var monsters = monstersData.map(function(monsterData, i) {
    var r = monsterData.rmmz || {};
    var monsterSpriteUrl = null;
    if (monsterData.sprites) {
      if (monsterData.sprites.battle) monsterSpriteUrl = monsterData._apiBase + monsterData.sprites.battle;
      else if (monsterData.sprites.sheet) monsterSpriteUrl = monsterData._apiBase + monsterData.sprites.sheet;
    }

    var m = {
      name: monsterData.name,
      spriteUrl: monsterSpriteUrl,
      spriteImg: null,
      isStaticSprite: true,
      hp: r.maxHp || 100,
      maxHp: r.maxHp || 100,
      atk: r.atk || 20,
      def: r.def || 10,
      agi: r.agi || 5,
      mat: r.mat || 0,
      mdf: r.mdf || 0,
      hit: r.hit || 95,
      eva: r.eva || 5,
      cri: r.cri || 4,
      gold: (monsterData.meta || {}).gold || 0,
      xp: r.xp || 0,
      isMonster: true,
      x: 0, y: 0, homeX: 0, homeY: 0,
      frame: 0, frameTimer: 0, facing: DIR_LEFT,
      animState: "idle", animTimer: 0,
      shakeTimer: 0, flashTimer: 0,
      drawSize: monsterDrawSize,
    };

    m.homeX = W - monsterDrawSize - 80;
    m.homeY = startY + i * (monsterDrawSize + 20);
    m.x = W + monsterDrawSize;
    m.y = m.homeY;

    if (m.spriteUrl) {
      loadSprite(m.spriteUrl, function (img) {
        m.spriteImg = img;
      });
    }

    return m;
  });

  // Position party on left
  var partyX = 120;
  var partyStartY = GROUND_Y - party.length * 70;
  party.forEach(function (p, i) {
    p.homeX = partyX;
    p.homeY = partyStartY + i * 80;
    p.x = -DRAW_W;
    p.y = p.homeY;
    p.facing = DIR_RIGHT;
  });

  // Turn order by AGI
  var allFighters = party.concat(monsters);
  var turnOrder = allFighters.slice().sort(function (a, b) { return b.agi - a.agi; });

  battle = {
    phase: "enter",
    phaseTimer: 0,
    party: party,
    monsters: monsters,
    allFighters: allFighters,
    turnOrder: turnOrder,
    turnIndex: 0,
    currentAction: null,
    log: [],
    floatingTexts: [],
    announceName: announceName,
  };
}

// Turn logic

function nextTurn() {
  var attempts = 0;
  while (attempts < battle.turnOrder.length) {
    var fighter = battle.turnOrder[battle.turnIndex % battle.turnOrder.length];
    battle.turnIndex++;
    attempts++;
    if (fighter.hp > 0) {
      startAction(fighter);
      return;
    }
  }
}

function startAction(attacker) {
  var target;
  if (attacker.isMonster) {
    var alive = battle.party.filter(function (p) { return p.hp > 0; });
    if (alive.length === 0) { battle.phase = "defeat"; battle.phaseTimer = 0; return; }
    target = alive[Math.floor(Math.random() * alive.length)];
  } else {
    var aliveMonsters = battle.monsters.filter(function (m) { return m.hp > 0; });
    if (aliveMonsters.length === 0) { battle.phase = "victory"; battle.phaseTimer = 0; return; }
    target = aliveMonsters[Math.floor(Math.random() * aliveMonsters.length)];
  }

  battle.currentAction = {
    attacker: attacker,
    target: target,
    phase: "step-forward",
    timer: 0,
    stepX: attacker.isMonster ? -80 : 80,
    origX: attacker.x,
  };
}

function updateAction(dt) {
  var a = battle.currentAction;
  a.timer += dt;

  if (a.phase === "step-forward") {
    a.attacker.x += (a.attacker.isMonster ? -1 : 1) * dt * 0.3;
    a.attacker.frameTimer += dt;
    a.attacker.frame = Math.floor(a.attacker.frameTimer / 150) % SPRITE_COLS;
    if (a.timer > 100) {
      a.phase = "strike";
      a.timer = 0;
    }
  }

  else if (a.phase === "strike") {
    if (!a.struck) {
      a.struck = true;
      var hitChance = (a.attacker.hit || 95) - (a.target.eva || 0);
      var roll = Math.random() * 100;
      var textX = a.target.isMonster ? a.target.x + a.target.drawSize / 2 : a.target.x + DRAW_W / 2;
      var textY = a.target.isMonster ? a.target.y - 10 : a.target.y - 25;

      if (roll > hitChance) {
        battle.floatingTexts.push({
          text: "MISS", x: textX, y: textY,
          timer: 0, color: "#8888aa", size: 28,
        });
      } else {
        var isCrit = Math.random() * 100 < (a.attacker.cri || 4);
        // atk² / (atk + def) - proportional at all stat levels, never bottoms out or explodes
        var rawDmg = Math.ceil(a.attacker.atk * a.attacker.atk / (a.attacker.atk + a.target.def));
        var variance = Math.floor(rawDmg * 0.2);
        var damage = rawDmg + Math.floor(Math.random() * variance * 2) - variance;
        damage = Math.max(1, damage);
        if (isCrit) damage = Math.floor(damage * 1.8);

        a.target.hp = Math.max(0, a.target.hp - damage);
        a.target.shakeTimer = isCrit ? 500 : 300;
        a.target.flashTimer = isCrit ? 400 : 200;

        battle.floatingTexts.push({
          text: "-" + damage, x: textX, y: textY,
          timer: 0,
          color: a.attacker.isMonster ? "#ff6666" : "#ffcc00",
          size: isCrit ? 38 : 28,
        });

        if (isCrit) {
          battle.floatingTexts.push({
            text: "CRITICAL!", x: textX, y: textY - 32,
            timer: 0, color: "#ff4400", size: 22,
          });
        }
      }
    }
    a.attacker.frame = 0;
    if (a.timer > 300) {
      a.phase = "step-back";
      a.timer = 0;
    }
  }

  else if (a.phase === "step-back") {
    a.attacker.x += (a.origX > a.attacker.x ? 1 : -1) * dt * 0.4;
    a.attacker.frameTimer += dt;
    a.attacker.frame = Math.floor(a.attacker.frameTimer / 150) % SPRITE_COLS;
    if (Math.abs(a.attacker.x - a.origX) < 3 || a.timer > 500) {
      a.attacker.x = a.origX;
      a.attacker.frame = 1;
      a.phase = "done";
      a.timer = 0;
    }
  }

  else if (a.phase === "done") {
    if (a.timer > 300) {
      battle.currentAction = null;
      if (battle.monsters.every(function (m) { return m.hp <= 0; })) {
        battle.phase = "victory";
        battle.phaseTimer = 0;
      } else if (battle.party.every(function (p) { return p.hp <= 0; })) {
        battle.phase = "defeat";
        battle.phaseTimer = 0;
      }
    }
  }
}

// --- Update ---

export function updateBattle(dt) {
  if (!battle) return;
  battle.phaseTimer += dt;

  // Floating texts
  for (var ft = battle.floatingTexts.length - 1; ft >= 0; ft--) {
    var f = battle.floatingTexts[ft];
    f.timer += dt;
    f.y -= dt * 0.04;
    if (f.timer > 1200) battle.floatingTexts.splice(ft, 1);
  }

  // Shake/flash + lazy sprite load
  battle.allFighters.forEach(function (f) {
    if (f.shakeTimer > 0) f.shakeTimer = Math.max(0, f.shakeTimer - dt);
    if (f.flashTimer > 0) f.flashTimer = Math.max(0, f.flashTimer - dt);
    if (f.spriteUrl && !f.spriteImg) {
      f.spriteImg = getCachedSprite(f.spriteUrl);
    }
  });

  if (battle.phase === "enter") {
    var allInPlace = true;
    battle.party.forEach(function (p) {
      if (Math.abs(p.x - p.homeX) > 3) {
        p.x += (p.homeX - p.x) * 0.08;
        p.frame = (Math.floor(p.frameTimer / 150) % SPRITE_COLS);
        p.frameTimer += dt;
        allInPlace = false;
      } else {
        p.x = p.homeX;
        p.frame = 1;
      }
    });
    battle.monsters.forEach(function(m) {
      if (Math.abs(m.x - m.homeX) > 3) {
        m.x += (m.homeX - m.x) * 0.06;
        allInPlace = false;
      } else {
        m.x = m.homeX;
      }
    });
    if (allInPlace && battle.phaseTimer > 500) {
      battle.phase = "announce";
      battle.phaseTimer = 0;
    }
  }

  else if (battle.phase === "announce") {
    if (battle.phaseTimer > 2000) {
      battle.phase = "fighting";
      battle.phaseTimer = 0;
      battle.turnIndex = 0;
      battle.currentAction = null;
    }
  }

  else if (battle.phase === "fighting") {
    if (battle.currentAction) {
      updateAction(dt);
    } else {
      nextTurn();
    }
  }

  else if (battle.phase === "victory" || battle.phase === "defeat") {
    // Report result to server once
    if (!battle.resultReported) {
      battle.resultReported = true;
      reportBattleResult(battle.phase === "victory");
    }
    if (battle.phaseTimer > 5000) {
      battle = null;
    }
  }

  else if (battle.phase === "skip") {
    if (battle.phaseTimer > 4000) {
      battle = null;
    }
  }
}

// --- Render ---

export function renderBattle(ctx) {
  if (!battle) return;

  ctx.clearRect(0, 0, W, H);

  // Skip phase
  if (battle.phase === "skip") {
    drawBanner(ctx, W / 2, H / 2, "A wild " + battle.announceName + " appeared!", {
      size: 36, color: "#b06020",
      subText: "No one was brave enough to fight...",
      subColor: "#ddbbaa",
    });
    return;
  }

  // Party (left side)
  battle.party.forEach(function (p) {
    var dx = p.shakeTimer > 0 ? (Math.random() - 0.5) * 6 : 0;
    var alpha = p.hp <= 0 ? 0.3 : (p.flashTimer > 0 ? 0.5 + Math.sin(p.flashTimer * 0.05) * 0.5 : 1);
    ctx.globalAlpha = alpha;
    if (p.spriteImg) {
      drawSprite(ctx, p.spriteImg, p.x + dx, p.y, p.facing, p.frame);
    } else {
      ctx.fillStyle = "#8b5cf6";
      ctx.fillRect(p.x + dx + 10, p.y + 10, DRAW_W - 20, DRAW_H - 10);
    }
    ctx.globalAlpha = 1;

    var cx = p.x + DRAW_W / 2;
    drawLabel(ctx, p.name, cx, p.y - 20);
    drawHpBar(ctx, cx - 40, p.y - 10, 80, 6, p.hp, p.maxHp);
  });

  // Monsters (right side)
  battle.monsters.forEach(function(m) {
    var mdx = m.shakeTimer > 0 ? (Math.random() - 0.5) * 8 : 0;
    var malpha = m.hp <= 0 ? 0.2 : (m.flashTimer > 0 ? 0.5 + Math.sin(m.flashTimer * 0.05) * 0.5 : 1);
    ctx.globalAlpha = malpha;
    if (m.spriteImg) {
      if (m.isStaticSprite) {
        ctx.drawImage(m.spriteImg, m.x + mdx, m.y, m.drawSize, m.drawSize);
      } else {
        drawSprite(ctx, m.spriteImg, m.x + mdx, m.y, m.facing, m.frame);
      }
    } else {
      ctx.fillStyle = "#e74c3c";
      ctx.fillRect(m.x + mdx + 20, m.y + 20, m.drawSize - 40, m.drawSize - 20);
    }
    ctx.globalAlpha = 1;

    var mcx = m.x + m.drawSize / 2;
    drawLabel(ctx, m.name, mcx, m.y - 20);
    drawHpBar(ctx, mcx - 60, m.y - 10, 120, 8, m.hp, m.maxHp);

    // Stats label only when single monster
    if (battle.monsters.length === 1) {
      ctx.save();
      ctx.font = "13px monospace";
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.textAlign = "center";
      var statsText = "ATK:" + m.atk + " DEF:" + m.def + " AGI:" + m.agi;
      var stw = ctx.measureText(statsText).width;
      ctx.fillRect(mcx - stw / 2 - 4, m.y + m.drawSize + 8, stw + 8, 18);
      ctx.fillStyle = "#aaaacc";
      ctx.fillText(statsText, mcx, m.y + m.drawSize + 22);
      ctx.restore();
    }
  });

  // Announce overlay
  if (battle.phase === "announce") {
    drawBanner(ctx, W / 2, H / 2, "A wild " + battle.announceName + " appeared!", {
      size: 44, color: "#b04010",
    });
  }

  // Victory / defeat
  if (battle.phase === "victory") {
    var xp = battle.monsters.reduce(function(s, m) { return s + (m.xp || 0); }, 0);
    var gold = battle.monsters.reduce(function(s, m) { return s + (m.gold || 0); }, 0);
    var rewardText = "+" + xp + " XP   +" + gold + " Gold";
    if (battle.rewardResults) {
      var lvlUps = battle.rewardResults.filter(function(r) { return r.leveledUp; });
      var tierUps = battle.rewardResults.filter(function(r) { return r.tieredUp; });
      if (lvlUps.length > 0) rewardText += "   LEVEL UP!";
      if (tierUps.length > 0) rewardText += "   TIER UP: " + tierUps[0].newTier;
    }
    drawBanner(ctx, W / 2, H / 2, "VICTORY!", {
      size: 56, color: "#3a7a1a",
      subText: rewardText,
      subColor: "#ffdd44",
    });
  } else if (battle.phase === "defeat") {
    drawBanner(ctx, W / 2, H / 2, "DEFEATED...", {
      size: 56, color: "#7a1010",
    });
  }

  // Floating damage texts
  battle.floatingTexts.forEach(function (ft) {
    var alpha = Math.max(0, 1 - ft.timer / 1200);
    var sz = ft.size || 28;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "bold " + sz + "px monospace";
    ctx.textAlign = "center";
    var tw = ctx.measureText(ft.text).width;
    var pad = 6;
    ctx.fillStyle = "rgba(30, 30, 50, 0.8)";
    ctx.fillRect(ft.x - tw / 2 - pad, ft.y - sz + 4, tw + pad * 2, sz + pad);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  });
}

// Report battle outcome to server for reward processing
function reportBattleResult(victory) {
  var url = (CFG.apiBase || "") + "/api/test/" + CFG.channel + "/encounter/result";
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ victory: victory }),
    signal: AbortSignal.timeout(5000),
  })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (data.rewards && battle) {
        battle.rewardResults = data.rewards;
      }
      console.log("[battle] result reported:", data);
    })
    .catch(function (err) {
      console.error("[battle] failed to report result:", err);
    });
}
