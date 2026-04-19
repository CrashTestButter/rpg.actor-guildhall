export function encounterTemplate(monsterApi: string, channel?: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Random Encounter!</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    :root { --bg: #0a0a14; --surface: #14142a; --border: #2a2a4a; --text: #e0e0f0; --muted: #7777aa; --accent: #7c5cbf; --hp: #e74c3c; --mp: #3498db; --gold: #f1c40f; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; background: var(--bg); color: var(--text); min-height: 100vh; display: flex; align-items: center; justify-content: center; }
    .encounter { text-align: center; max-width: 520px; width: 100%; padding: 2rem; }
    .encounter h1 { font-size: 1.2rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.2em; margin-bottom: 0.5rem; }
    .monster-name { font-size: 2.2rem; font-weight: 700; color: var(--accent); margin-bottom: 0.4rem; opacity: 0; transform: scale(0.8); transition: all 0.5s ease; }
    .monster-name.show { opacity: 1; transform: scale(1); }
    .dr-row { display: flex; align-items: center; justify-content: center; gap: 0.5rem; margin-bottom: 1.2rem; min-height: 1.6rem; }
    .dr-badge { font-size: 0.9rem; font-weight: 700; padding: 0.2rem 0.6rem; border-radius: 6px; background: var(--surface); border: 1px solid var(--border); }
    .dr-match { font-size: 0.85rem; padding: 0.2rem 0.6rem; border-radius: 6px; border: 1px solid currentColor; }
    .sprite-box { width: 192px; height: 192px; margin: 0 auto 1.5rem; background: var(--surface); border: 2px solid var(--border); border-radius: 12px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .sprite-box img { image-rendering: pixelated; width: 100%; height: 100%; object-fit: contain; padding: 16px; }
    .sprite-box .placeholder { color: var(--muted); font-size: 3rem; }
    .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; text-align: left; margin-bottom: 1.5rem; }
    .stat { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 0.5rem 0.75rem; display: flex; justify-content: space-between; font-size: 0.9rem; opacity: 0; transform: translateY(8px); transition: all 0.3s ease; }
    .stat.show { opacity: 1; transform: translateY(0); }
    .stat .label { color: var(--muted); }
    .stat .value { font-weight: 600; font-variant-numeric: tabular-nums; }
    .stat .value.hp { color: var(--hp); }
    .stat .value.mp { color: var(--mp); }
    .stat .value.gold { color: var(--gold); }
    .stat.full-width { grid-column: 1 / -1; }
    .bar { height: 6px; border-radius: 3px; background: var(--border); margin-top: 0.3rem; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 3px; transition: width 1s ease; }
    .bar-fill.hp { background: var(--hp); }
    .bar-fill.mp { background: var(--mp); }
    .meta-tags { display: flex; flex-wrap: wrap; gap: 0.4rem; justify-content: center; margin-bottom: 1.5rem; }
    .tag { background: var(--surface); border: 1px solid var(--border); border-radius: 20px; padding: 0.2rem 0.7rem; font-size: 0.8rem; color: var(--muted); }
    .btn { padding: 0.6rem 1.5rem; border: none; border-radius: 8px; font-size: 0.95rem; cursor: pointer; color: #fff; background: var(--accent); transition: opacity 0.15s; }
    .btn:hover { opacity: 0.85; }
    .loading { color: var(--muted); font-size: 1.1rem; }
    .loading .dots::after { content: ''; animation: dots 1.5s steps(4) infinite; }
    @keyframes dots { 0% { content: ''; } 25% { content: '.'; } 50% { content: '..'; } 75% { content: '...'; } }
    .credits { margin-top: 1rem; font-size: 0.75rem; color: var(--muted); }
    .credits a { color: var(--accent); }

    /* Party panel */
    .party-panel { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 0.75rem 1rem; margin-bottom: 1.5rem; text-align: left; font-size: 0.85rem; display: none; }
    .party-panel.loaded { display: block; }
    .party-header { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
    .party-count { color: var(--text); font-weight: 600; }
    .party-levels { color: var(--muted); }
    .party-sdr { font-weight: 700; padding: 0.15rem 0.5rem; border-radius: 5px; background: var(--bg); border: 1px solid var(--border); font-size: 0.82rem; }
    .party-history { display: flex; gap: 0.4rem; flex-wrap: wrap; margin-top: 0.5rem; }
    .hist-badge { font-size: 0.75rem; padding: 0.15rem 0.5rem; border-radius: 5px; border: 1px solid var(--border); background: var(--bg); color: var(--muted); white-space: nowrap; }
    .hist-badge .wl { font-weight: 700; margin-left: 0.2rem; }
    .hist-badge .wl.w { color: #4caf50; }
    .hist-badge .wl.l { color: #e74c3c; }

    /* DR filter */
    .dr-filter { display: flex; align-items: center; gap: 0.5rem; justify-content: center; margin-top: 0.75rem; font-size: 0.85rem; color: var(--muted); }
    .dr-filter input { width: 54px; padding: 0.25rem 0.4rem; background: var(--surface); border: 1px solid var(--border); border-radius: 6px; color: var(--text); font-size: 0.85rem; text-align: center; }
  </style>
</head>
<body>
  <div class="encounter">
    ${channel ? `<div class="party-panel" id="partyPanel">
      <div class="party-header">
        <span class="party-count" id="partyCount">-</span>
        <span class="party-levels" id="partyLevels"></span>
        <span class="party-sdr" id="partySdr"></span>
      </div>
      <div class="party-history" id="partyHistory"></div>
    </div>` : ""}

    <div id="loading" class="loading">
      <h1>Searching the wild</h1>
      <p>A monster approaches<span class="dots"></span></p>
    </div>

    <div id="result" style="display:none;">
      <h1>A wild monster appeared!</h1>
      <div class="monster-name" id="name"></div>
      <div class="dr-row" id="drRow"></div>
      <div class="sprite-box" id="spriteBox"><span class="placeholder">?</span></div>
      <div class="stat-grid" id="stats"></div>
      <div class="meta-tags" id="meta"></div>
      <div class="credits" id="credits"></div>
      <button class="btn" onclick="newEncounter()">New Encounter</button>
      <div class="dr-filter">
        DR range:
        <input type="number" id="minDr" placeholder="min" min="1">
        –
        <input type="number" id="maxDr" placeholder="max" min="1">
      </div>
    </div>
  </div>

  <script>
    var API_BASE = "${monsterApi}";
    var CHANNEL = ${JSON.stringify(channel ?? null)};
    var DELAY = 3000;
    var partySummary = null;

    function drColor(dr) {
      if (dr <= 5)  return "#4caf50";
      if (dr <= 10) return "#8bc34a";
      if (dr <= 15) return "#ffeb3b";
      if (dr <= 20) return "#ff9800";
      if (dr <= 25) return "#f44336";
      return "#ce93d8";
    }

    function loadPartySummary() {
      if (!CHANNEL) return;
      fetch("/api/party-summary/" + CHANNEL)
        .then(r => r.json())
        .then(function(data) {
          partySummary = data;
          var panel = document.getElementById("partyPanel");
          if (!panel) return;
          panel.classList.add("loaded");

          var countEl = document.getElementById("partyCount");
          countEl.textContent = data.playerCount + " player" + (data.playerCount !== 1 ? "s" : "") + " in scene";

          var levelsEl = document.getElementById("partyLevels");
          if (data.playerCount > 0) {
            levelsEl.textContent = "Levels: " + data.minLevel + "–" + data.maxLevel + " (median: " + data.medianLevel + ")";
          } else {
            levelsEl.textContent = "No players";
          }

          var sdrEl = document.getElementById("partySdr");
          sdrEl.textContent = "Suggested DR: " + data.suggestedDr;
          sdrEl.style.color = drColor(data.suggestedDr);
          sdrEl.style.borderColor = drColor(data.suggestedDr) + "66";

          var histEl = document.getElementById("partyHistory");
          var recent = data.recentEncounters.slice(0, 3);
          histEl.innerHTML = recent.map(function(e) {
            var wl = e.victory
              ? '<span class="wl w">W</span>'
              : '<span class="wl l">L</span>';
            return '<span class="hist-badge">' + escHtml(e.monsterName) + ' DR' + e.monsterDr + wl + '</span>';
          }).join('');
        })
        .catch(function() {});
    }

    function escHtml(s) {
      return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    }

    function newEncounter() {
      document.getElementById("loading").style.display = "";
      document.getElementById("result").style.display = "none";

      var minDrEl = document.getElementById("minDr");
      var maxDrEl = document.getElementById("maxDr");
      var minDr = minDrEl && minDrEl.value ? parseInt(minDrEl.value) : null;
      var maxDr = maxDrEl && maxDrEl.value ? parseInt(maxDrEl.value) : null;

      // Fetch total count, then pick a random one
      var listUrl = API_BASE + "/api/monsters?limit=1";
      if (minDr != null && !isNaN(minDr)) listUrl += "&min_dr=" + minDr;
      if (maxDr != null && !isNaN(maxDr)) listUrl += "&max_dr=" + maxDr;

      fetch(listUrl)
        .then(r => r.json())
        .then(data => {
          var total = data.total || 1;
          var randomOffset = Math.floor(Math.random() * total);
          var pickUrl = API_BASE + "/api/monsters?limit=1&offset=" + randomOffset;
          if (minDr != null && !isNaN(minDr)) pickUrl += "&min_dr=" + minDr;
          if (maxDr != null && !isNaN(maxDr)) pickUrl += "&max_dr=" + maxDr;
          return fetch(pickUrl);
        })
        .then(r => r.json())
        .then(data => {
          if (!data.monsters || data.monsters.length === 0) throw new Error("No monsters");
          var monster = data.monsters[0];
          // Fetch full detail
          return fetch(API_BASE + "/api/monsters/" + monster.id).then(r => r.json());
        })
        .then(monster => {
          setTimeout(function() { showMonster(monster); }, DELAY);
        })
        .catch(err => {
          document.getElementById("loading").innerHTML = '<h1>Error</h1><p>' + err.message + '</p>';
        });
    }

    function showMonster(m) {
      document.getElementById("loading").style.display = "none";
      document.getElementById("result").style.display = "";

      // Name
      var nameEl = document.getElementById("name");
      nameEl.textContent = m.name;
      nameEl.classList.remove("show");
      requestAnimationFrame(function() { requestAnimationFrame(function() { nameEl.classList.add("show"); }); });

      // DR comparison
      var drRow = document.getElementById("drRow");
      if (drRow) {
        var dr = m.dr || 0;
        var color = drColor(dr);
        var badge = '<span class="dr-badge" style="color:' + color + ';border-color:' + color + '66">DR ' + dr + '</span>';
        var matchHtml = '';
        if (partySummary && partySummary.playerCount > 0) {
          var sdr = partySummary.suggestedDr;
          var diff = dr - sdr;
          var label, matchColor;
          if (diff >= 8) {
            label = 'Deadly'; matchColor = '#f44336';
          } else if (diff >= 3) {
            label = 'Challenging'; matchColor = '#ff9800';
          } else if (diff >= -3) {
            label = 'Perfect match'; matchColor = '#4caf50';
          } else {
            label = 'Too easy'; matchColor = '#3498db';
          }
          matchHtml = '<span class="dr-match" style="color:' + matchColor + ';border-color:' + matchColor + '66">' + label + '</span>';
        }
        drRow.innerHTML = badge + matchHtml;
      }

      // Sprite
      var box = document.getElementById("spriteBox");
      if (m.sprites && m.sprites.battle) {
        box.innerHTML = '<img src="' + API_BASE + m.sprites.battle + '" alt="' + escHtml(m.name) + '">';
      } else if (m.sprites && m.sprites.sheet) {
        box.innerHTML = '<img src="' + API_BASE + m.sprites.sheet + '" alt="' + escHtml(m.name) + '">';
      } else {
        box.innerHTML = '<span class="placeholder">?</span>';
      }

      // Stats
      var r = m.rmmz;
      var stats = [
        { l: "HP", v: r.hp + " / " + r.maxHp, c: "hp", bar: r.maxHp > 0 ? (r.hp / r.maxHp) : 0, bc: "hp" },
        { l: "MP", v: r.mp + " / " + r.maxMp, c: "mp", bar: r.maxMp > 0 ? (r.mp / r.maxMp) : 0, bc: "mp" },
        { l: "ATK", v: r.atk }, { l: "DEF", v: r.def },
        { l: "MAT", v: r.mat }, { l: "MDF", v: r.mdf },
        { l: "AGI", v: r.agi }, { l: "LUK", v: r.luk },
        { l: "HIT", v: r.hit + "%" }, { l: "EVA", v: r.eva + "%" },
        { l: "CRI", v: r.cri + "%" }, { l: "Level", v: r.level },
        { l: "XP Reward", v: r.xp }, { l: "Gold", v: m.meta.gold, c: "gold" },
      ];

      var grid = document.getElementById("stats");
      grid.innerHTML = stats.map(function(s, i) {
        var cls = s.c ? ' ' + s.c : '';
        var barHtml = s.bar !== undefined
          ? '<div class="bar"><div class="bar-fill ' + (s.bc || '') + '" style="width: 0%;" data-w="' + Math.round(s.bar * 100) + '%"></div></div>'
          : '';
        return '<div class="stat" style="transition-delay: ' + (i * 50) + 'ms;"><span class="label">' + s.l + '</span><span class="value' + cls + '">' + s.v + '</span>' + barHtml + '</div>';
      }).join('');

      // Animate stats in
      requestAnimationFrame(function() {
        grid.querySelectorAll('.stat').forEach(function(el) { el.classList.add('show'); });
        // Animate bars
        setTimeout(function() {
          grid.querySelectorAll('.bar-fill').forEach(function(el) {
            el.style.width = el.dataset.w;
          });
        }, 300);
      });

      // Meta tags
      var tags = [];
      if (m.meta.location) tags.push(m.meta.location);
      if (m.meta.specialAttacks) m.meta.specialAttacks.forEach(function(a) { tags.push(a); });
      if (r.class) tags.push(r.class);
      var metaEl = document.getElementById("meta");
      metaEl.innerHTML = tags.map(function(t) { return '<span class="tag">' + escHtml(t) + '</span>'; }).join('');

      // Credits
      var creditsEl = document.getElementById("credits");
      var creditParts = [];
      if (m.sprites && m.sprites.credits) {
        Object.entries(m.sprites.credits).forEach(function([type, c]) {
          if (c && c.name) {
            var link = c.name.startsWith('http') ? '<a href="' + c.name + '" target="_blank">' + escHtml(c.name) + '</a>' : escHtml(c.name);
            creditParts.push(type + ' sprite: ' + link + (c.license ? ' (' + escHtml(c.license) + ')' : ''));
          }
        });
      }
      creditsEl.innerHTML = creditParts.length > 0 ? 'Credits: ' + creditParts.join(' | ') : '';
    }

    // Listen for postMessage from admin panel
    window.addEventListener("message", function(e) {
      if (e.data && e.data.type === "encounter" && e.data.monster) {
        if (e.data.apiBase) API_BASE = e.data.apiBase;
        document.getElementById("loading").style.display = "";
        document.getElementById("result").style.display = "none";
        setTimeout(function() { showMonster(e.data.monster); }, DELAY);
      }
    });

    // Start first encounter + load party summary
    loadPartySummary();
    newEncounter();
  </script>
</body>
</html>`;
}
