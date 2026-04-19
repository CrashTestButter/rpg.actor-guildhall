function escHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function adminTemplate(channel: string, cfg: any): string {
  const ch = escHtml(channel);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Admin - ${ch}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    :root { --bg: #0f0f1a; --surface: #1a1a2e; --border: #333355; --text: #e0e0f0; --muted: #8888aa; --accent: #7c5cbf; --danger: #e74c3c; }
    body { font-family: system-ui, sans-serif; background: var(--bg); color: var(--text); }
    .layout { display: grid; grid-template-columns: 1fr 380px; height: 100vh; }
    .preview { position: relative; background: #111; overflow: hidden; }
    .preview iframe { width: 100%; height: 100%; border: none; }
    .sidebar { background: var(--surface); border-left: 1px solid var(--border); padding: 1rem; overflow-y: auto; display: flex; flex-direction: column; gap: 1rem; }
    h2 { font-size: 1.1rem; color: var(--accent); border-bottom: 1px solid var(--border); padding-bottom: 0.4rem; }
    .btn { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.45rem 0.9rem; border: none; border-radius: 5px; font-size: 0.85rem; cursor: pointer; color: #fff; transition: opacity 0.15s; }
    .btn:hover { opacity: 0.85; }
    .btn-accent { background: var(--accent); }
    .btn-danger { background: var(--danger); }
    .btn-muted { background: #444466; }
    .btn-sm { padding: 0.25rem 0.5rem; font-size: 0.8rem; }
    input[type="text"], input[type="number"] { background: var(--bg); border: 1px solid var(--border); color: var(--text); padding: 0.4rem 0.6rem; border-radius: 5px; font-size: 0.85rem; width: 100%; }
    input[type="range"] { width: 100%; accent-color: var(--accent); cursor: pointer; margin-top: 0.35rem; }
    input:focus { outline: none; border-color: var(--accent); }
    label { font-size: 0.8rem; color: var(--muted); display: block; margin-bottom: 0.2rem; }
    .row { display: flex; gap: 0.5rem; align-items: end; }
    .row > * { flex: 1; }
    .char-list { display: flex; flex-direction: column; gap: 0.4rem; }
    .char-item { display: flex; align-items: center; justify-content: space-between; background: var(--bg); padding: 0.4rem 0.6rem; border-radius: 5px; font-size: 0.85rem; }
    .char-item img { width: 32px; height: 32px; image-rendering: pixelated; margin-right: 0.5rem; border-radius: 3px; }
    .char-info { display: flex; align-items: center; }
    .toast { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: var(--accent); color: #fff; padding: 0.5rem 1.2rem; border-radius: 6px; font-size: 0.85rem; opacity: 0; transition: opacity 0.3s; pointer-events: none; z-index: 100; }
    .toast.show { opacity: 1; }
    .section { display: flex; flex-direction: column; gap: 0.5rem; }
    .tabs { display: flex; border-bottom: 1px solid var(--border); margin-bottom: 0; }
    .tab { flex: 1; padding: 0.5rem; text-align: center; cursor: pointer; font-size: 0.85rem; color: var(--muted); background: transparent; border: none; border-bottom: 2px solid transparent; transition: all 0.15s; }
    .tab:hover { color: var(--text); }
    .tab.active { color: var(--accent); border-bottom-color: var(--accent); }
    .preview-frame { width: 100%; height: 100%; border: none; }
    .lib-tile { width:100%; aspect-ratio:1; background:var(--bg); border:2px solid var(--border); border-radius:6px; cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:center; font-size:0.7rem; color:var(--muted); transition:border-color 0.15s; gap:4px; position:relative; }
    .lib-tile:hover { border-color:var(--accent); }
    .lib-tile .edit-btn { position:absolute;top:3px;right:3px;width:16px;height:16px;border-radius:3px;background:var(--surface);border:1px solid var(--border);font-size:9px;cursor:pointer;display:none;align-items:center;justify-content:center;color:var(--muted);padding:0;line-height:1; }
    .lib-tile:hover .edit-btn { display:flex; }
    .lib-tile .edit-btn:hover { background:var(--accent);color:#fff;border-color:var(--accent); }
    .dir-btn { background:var(--bg);border:1px solid var(--border);border-radius:3px;cursor:pointer;color:var(--muted);font-size:0.85rem;padding:2px;line-height:1;transition:all 0.1s; }
    .dir-btn:hover,.dir-btn.active { background:var(--accent);color:#fff;border-color:var(--accent); }
    .encounter-info { font-size: 0.8rem; max-height: 180px; overflow-y: auto; }
    .encounter-info .m-name { font-size: 1rem; font-weight: 600; color: var(--accent); }
    .encounter-info .m-stat { display: flex; justify-content: space-between; padding: 0.15rem 0; border-bottom: 1px solid var(--border); }
    .encounter-info .m-stat:last-child { border: none; }
    .encounter-info .m-label { color: var(--muted); }
    .encounter-info .m-sprite { width: 64px; height: 64px; image-rendering: pixelated; object-fit: contain; background: var(--surface); border-radius: 5px; padding: 4px; margin: 0.4rem 0; }
    .gather-status { background: var(--bg); border: 1px solid var(--accent); border-radius: 6px; padding: 0.6rem; display: flex; flex-direction: column; gap: 0.3rem; align-items: center; text-align: center; }
    .gather-countdown { font-size: 2rem; font-weight: bold; color: var(--accent); font-family: monospace; line-height: 1; }
    .gather-fighters { font-size: 0.8rem; color: var(--muted); }
    .btn-launch { background: #1a6b2e; width: 100%; font-size: 0.95rem; justify-content: center; padding: 0.6rem; }
    .btn-launch:hover { background: #217a37; }
    .admin-party-panel { margin-bottom: 0.5rem; font-size: 0.8rem; }
    .admin-party-header { display: flex; align-items: baseline; gap: 0.5rem; flex-wrap: wrap; }
    .admin-party-sdr { font-weight: 700; padding: 0.1rem 0.45rem; border-radius: 4px; background: var(--surface); border: 1px solid var(--border); font-size: 0.78rem; }
    .admin-hist-row { display: flex; gap: 0.3rem; flex-wrap: wrap; margin-top: 0.3rem; }
    .admin-hist-badge { font-size: 0.72rem; padding: 0.1rem 0.4rem; border-radius: 4px; border: 1px solid var(--border); background: var(--surface); color: var(--muted); white-space: nowrap; }
    .admin-hist-badge .wl { font-weight: 700; margin-left: 0.2rem; }
    .admin-hist-badge .wl.w { color: #4caf50; }
    .admin-hist-badge .wl.l { color: #e74c3c; }
    .m-dr-row { display: flex; align-items: center; gap: 0.4rem; padding: 0.25rem 0; border-bottom: 1px solid var(--border); }
    .m-dr-badge { font-weight: 700; padding: 0.1rem 0.4rem; border-radius: 4px; border: 1px solid var(--border); background: var(--bg); font-size: 0.8rem; }
    .m-dr-match { font-size: 0.75rem; padding: 0.1rem 0.4rem; border-radius: 4px; border: 1px solid currentColor; }
    select { background: var(--bg); border: 1px solid var(--border); color: var(--text); padding: 0.4rem 0.6rem; border-radius: 5px; font-size: 0.85rem; width: 100%; }
    .layer-row { display: flex; align-items: center; gap: 4px; padding: 4px 0; border-bottom: 1px solid var(--border); }
    .layer-row:last-child { border-bottom: none; }
    .layer-name { flex: 1; font-size: 0.85rem; }
    .layer-special { font-size: 0.7rem; color: var(--accent); margin-left: 4px; }
    .layer-reorder-btn { background: #333355; border: none; color: var(--muted); cursor: pointer; border-radius: 3px; padding: 1px 5px; font-size: 0.8rem; line-height: 1.4; }
    .layer-reorder-btn:hover { color: var(--text); }
    .layer-reorder-btn:disabled { opacity: 0.2; cursor: default; }
    .sit-dir-btn { background: #444466; }
    .seat-slot-row { display:flex; align-items:center; gap:3px; padding:2px 3px; border-radius:3px; cursor:pointer; }
    .seat-slot-row:hover { background:rgba(124,92,191,0.1); }
    .seat-slot-row.selected { background:rgba(124,92,191,0.15); }
    .slot-dir-btn { background:var(--bg);border:1px solid var(--border);border-radius:2px;cursor:pointer;color:var(--muted);font-size:0.75rem;padding:1px 4px;line-height:1.3;transition:all 0.1s; }
    .slot-dir-btn:hover,.slot-dir-btn.active { background:var(--accent);color:#fff;border-color:var(--accent); }
    .checkbox-label { display: flex; align-items: center; gap: 0.3rem; cursor: pointer; font-size: 0.85rem; color: var(--muted); }
    .panel { background: var(--bg); border: 1px solid var(--border); border-radius: 5px; padding: 0.6rem; }
    .count-btn.active { background: var(--accent); }
  </style>
</head>
<body>
  <div class="layout">
    <div class="preview">
      <div class="tabs">
        <button class="tab active" data-tab="scene" onclick="switchTab(this)">Scene</button>
        <button class="tab" data-tab="encounter" onclick="switchTab(this)">Encounter</button>
        <button class="tab" data-tab="editor" onclick="switchTab(this)">Editor</button>
      </div>
      <iframe id="frame-scene" class="preview-frame" src="/test/${ch}"></iframe>
      <div id="frame-editor" style="width:100%;height:100%;background:#1a1a2e;overflow:hidden;display:none;">
        <canvas id="editorCanvas" tabindex="0" style="display:block;margin:auto;cursor:crosshair;outline:none;"></canvas>
      </div>
      <!-- encounter tab reuses frame-scene -->
    </div>
    <div class="sidebar">
      <h2>Guildhall: #${ch}</h2>

      <div id="panel-editor" style="display:none;">
        <div class="section">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.5rem;">
            <h2 style="margin:0;">Furniture Library</h2>
            <button class="btn btn-muted btn-sm" onclick="openLibraryEditor(null)">+ New</button>
          </div>
          <div id="furnitureLibrary" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;"></div>
        </div>

        <div id="libraryEditorPanel" style="display:none;" class="section">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.6rem;">
            <h2 style="margin:0;" id="libEditorTitle">Edit Item</h2>
            <button class="btn btn-muted btn-sm" onclick="closeLibraryEditor()">✕</button>
          </div>
          <div>
            <label>Name</label>
            <input type="text" id="libName" maxlength="50" style="width:100%;">
          </div>
          <div style="margin-top:0.5rem;">
            <label>Image</label>
            <div style="display:flex;gap:0.4rem;align-items:center;">
              <canvas id="libPreviewCanvas" width="48" height="48" style="width:48px;height:48px;background:var(--bg);border:1px solid var(--border);border-radius:4px;image-rendering:pixelated;flex-shrink:0;"></canvas>
              <div style="flex:1;min-width:0;">
                <input type="file" id="libImageUpload" accept="image/*" style="font-size:0.75rem;color:var(--muted);width:100%;">
                <div id="libSpriteKey" style="font-size:0.7rem;color:var(--muted);margin-top:0.2rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></div>
              </div>
            </div>
          </div>
          <div style="margin-top:0.5rem;display:flex;gap:0.5rem;align-items:center;">
            <label class="checkbox-label"><input type="checkbox" id="libIsSeat"> Seat</label>
            <div style="flex:1;"></div>
            <label style="font-size:0.8rem;color:var(--muted);">Scale</label>
            <input type="number" id="libScale" min="0.3" max="3" step="0.1" value="1" style="width:60px;">
          </div>
          <div id="libSeatOptions" style="display:none;margin-top:0.5rem;">
            <div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.4rem;">
              <label style="font-size:0.8rem;color:var(--muted);white-space:nowrap;">Sit Radius</label>
              <input type="range" id="libRadius" min="0.01" max="0.2" step="0.005" value="0.05" style="flex:1;">
              <span id="libRadiusVal" style="font-size:0.75rem;color:var(--muted);width:36px;text-align:right;">0.05</span>
            </div>
            <div>
              <label style="font-size:0.8rem;color:var(--muted);">Sit Direction</label>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px;width:90px;margin-top:0.25rem;" id="libDirPicker">
                <div></div>
                <button class="dir-btn" data-dir="0" title="Up">↑</button>
                <div></div>
                <button class="dir-btn" data-dir="3" title="Left">←</button>
                <button class="dir-btn dir-none" data-dir="-1" title="None">·</button>
                <button class="dir-btn" data-dir="1" title="Right">→</button>
                <div></div>
                <button class="dir-btn" data-dir="2" title="Down">↓</button>
                <div></div>
              </div>
            </div>
            <div id="libSeatEditorSection" style="margin-top:0.5rem;">
              <label style="font-size:0.75rem;color:var(--muted);display:block;margin-bottom:0.25rem;">Seat Positions <span style="font-size:0.65rem;opacity:0.7;">(click to add · drag to move · right-click to remove)</span></label>
              <div style="display:flex;align-items:center;gap:0.4rem;margin-bottom:0.3rem;">
                <label style="font-size:0.75rem;color:var(--muted);white-space:nowrap;">Char scale</label>
                <input type="range" id="seatCharScale" min="1" max="5" step="1" value="3" oninput="seatCharScaleChanged()" style="flex:1;">
                <span id="seatCharScaleVal" style="font-size:0.75rem;color:var(--muted);width:20px;text-align:right;">3×</span>
              </div>
              <canvas id="seatEditorCanvas" width="400" height="400"
                style="width:100%;aspect-ratio:1/1;background:#0a0a14;border:1px solid var(--border);border-radius:4px;cursor:crosshair;display:block;image-rendering:pixelated;"></canvas>
              <div id="seatSlotList" style="display:flex;flex-direction:column;gap:2px;margin-top:4px;font-size:0.75rem;"></div>
              <button onclick="clearAllSeats()" class="btn btn-danger btn-sm" style="margin-top:4px;font-size:0.7rem;width:100%;">Clear All Seats</button>
            </div>
          </div>
          <div style="display:flex;gap:0.4rem;margin-top:0.8rem;flex-wrap:wrap;">
            <button class="btn btn-accent btn-sm" onclick="saveLibraryItem()" style="flex:1;">Save</button>
            <button class="btn btn-muted btn-sm" id="libResetBtn" onclick="resetLibraryItem()" style="display:none;">Reset</button>
            <button class="btn btn-danger btn-sm" id="libDeleteBtn" onclick="deleteLibraryItem()" style="display:none;">Delete</button>
          </div>
        </div>

        <div class="section">
          <h2>Upload Custom Sprite</h2>
          <input type="file" id="furnitureUpload" accept="image/*" style="font-size:0.8rem;color:var(--muted);width:100%;">
          <button class="btn btn-muted btn-sm" onclick="uploadSprite()" style="margin-top:0.3rem;">Upload & Place</button>
        </div>
        <div class="section" id="propPanel" style="display:none;">
          <h2>Selected Item</h2>
          <div>
            <label>Scale</label>
            <div style="display:flex;align-items:center;gap:0.5rem;">
              <input type="range" id="propScale" min="0.3" max="3" step="0.1" value="1" oninput="updateProp()" style="flex:1;">
              <span id="propScaleVal" style="font-size:0.8rem;color:var(--muted);min-width:2rem;">1.0</span>
            </div>
          </div>
          <div style="padding:0.3rem 0;">
            <label class="checkbox-label"><input type="checkbox" id="propSeat" onchange="updateProp()"> Characters can sit here</label>
          </div>
          <div id="propRadiusRow">
            <label>Attraction Radius</label>
            <div style="display:flex;align-items:center;gap:0.5rem;">
              <input type="range" id="propRadius" min="0.01" max="0.2" step="0.005" value="0.05" oninput="updateProp()" style="flex:1;">
              <span id="propRadiusVal" style="font-size:0.8rem;color:var(--muted);min-width:2rem;">0.05</span>
            </div>
          </div>
          <div id="propDirectionRow">
            <label>Sit Orientation</label>
            <div style="display:flex;gap:0.3rem;">
              <button class="btn btn-sm sit-dir-btn" data-dir="" onclick="setSitDirection(null)" title="Default (down)">&#x2205;</button>
              <button class="btn btn-sm sit-dir-btn" data-dir="0" onclick="setSitDirection(0)" title="Down">&#x2193;</button>
              <button class="btn btn-sm sit-dir-btn" data-dir="1" onclick="setSitDirection(1)" title="Left">&#x2190;</button>
              <button class="btn btn-sm sit-dir-btn" data-dir="2" onclick="setSitDirection(2)" title="Right">&#x2192;</button>
              <button class="btn btn-sm sit-dir-btn" data-dir="3" onclick="setSitDirection(3)" title="Up">&#x2191;</button>
            </div>
          </div>
          <div id="propAnimSection" style="display:none;">
            <label style="font-size:0.75rem;color:var(--accent);margin-top:0.3rem;display:block;">Spritesheet Animation</label>
            <div class="row" style="margin-top:0.2rem;">
              <div>
                <label>Columns (0 = off)</label>
                <input type="number" id="propAnimCols" min="0" max="64" value="0" oninput="updateAnimProp()">
              </div>
              <div>
                <label>Row</label>
                <input type="number" id="propAnimRow" min="0" max="32" value="0" oninput="updateAnimProp()">
              </div>
            </div>
            <div class="row">
              <div>
                <label>Frame W (px, 0=auto)</label>
                <input type="number" id="propAnimFW" min="0" value="0" oninput="updateAnimProp()">
              </div>
              <div>
                <label>Frame H (px, 0=auto)</label>
                <input type="number" id="propAnimFH" min="0" value="0" oninput="updateAnimProp()">
              </div>
            </div>
            <div>
              <label>Speed (ms/frame)</label>
              <input type="number" id="propAnimSpeed" min="16" max="5000" value="150" oninput="updateAnimProp()">
            </div>
          </div>
          <div>
            <label>Layer</label>
            <select id="propLayer" onchange="updateFurnitureLayer()"></select>
          </div>
          <button class="btn btn-danger btn-sm" onclick="deleteSelected()">Delete Item</button>
        </div>
        <div class="section">
          <h2>Layers</h2>
          <div id="layerList" style="font-size:0.85rem;"></div>
          <div class="row" style="margin-top:0.5rem;">
            <input type="text" id="newLayerName" placeholder="New layer name">
            <button class="btn btn-accent btn-sm" onclick="addEditorLayer()" style="white-space:nowrap;">+ Add</button>
          </div>
        </div>
        <div class="section">
          <h2>Placed Items</h2>
          <div id="placedList" style="font-size:0.85rem;color:var(--muted);">None</div>
        </div>
      </div>

      <div class="section" id="panel-encounter" style="display:none;">
        <h2>Encounter Control</h2>

        <div id="adminPartyPanel" class="panel admin-party-panel" style="display:none;">
          <div class="admin-party-header">
            <span id="adminPartyCount" style="font-weight:600;color:var(--text);">-</span>
            <span id="adminPartyLevels" style="color:var(--muted);"></span>
            <span class="admin-party-sdr" id="adminPartySdr"></span>
          </div>
          <div class="admin-hist-row" id="adminPartyHistory"></div>
        </div>

        <div>
          <label>Monster API</label>
          <input type="text" id="monsterApi" value="https://monster-database.todi.wtf">
        </div>
        <div class="row" style="align-items:end;">
          <div>
            <label>DR Range</label>
            <div style="display:flex;align-items:center;gap:0.3rem;">
              <input type="number" id="minDr" placeholder="min" min="1" max="30" style="width:56px;flex:0 0 56px;">
              <span style="color:var(--muted);">–</span>
              <input type="number" id="maxDr" placeholder="max" min="1" max="30" style="width:56px;flex:0 0 56px;">
            </div>
          </div>
          <button class="btn btn-muted btn-sm" id="btnUsePDr" onclick="usePartyDr()" style="display:none;flex:0 0 auto;">Party DR</button>
        </div>
        <div>
          <label>Monster Count</label>
          <div style="display:flex;gap:0.4rem;">
            <button class="btn btn-muted btn-sm count-btn active" data-count="1" onclick="setCount(this)">1</button>
            <button class="btn btn-muted btn-sm count-btn" data-count="2" onclick="setCount(this)">2</button>
            <button class="btn btn-muted btn-sm count-btn" data-count="3" onclick="setCount(this)">3</button>
            <button class="btn btn-muted btn-sm count-btn" data-count="4" onclick="setCount(this)">4</button>
          </div>
        </div>
        <div class="row">
          <button class="btn btn-muted" onclick="previewRandomMonster()">🎲 Roll Random</button>
          <button class="btn btn-muted" onclick="previewMonsterById()">By ID</button>
          <input type="number" id="monsterId" min="1" placeholder="ID" style="max-width:70px;flex:0 0 70px;">
        </div>

        <div id="encounterResult"></div>

        <button class="btn btn-launch" id="btnLaunchGather" onclick="launchGather()" style="display:none;">⚔ Launch Encounter</button>

        <div id="gatherStatus" class="gather-status" style="display:none;">
          <div class="gather-countdown" id="gatherCountdown">--</div>
          <div class="gather-fighters" id="gatherFighters">0 fighters ready</div>
          <button class="btn btn-danger btn-sm" onclick="cancelGather()">Cancel Gather</button>
        </div>

        <div>
          <label>Gather Time (seconds)</label>
          <div class="row">
            <input type="number" id="cfgGatherDuration" value="30" min="5" max="120">
            <button class="btn btn-muted btn-sm" onclick="saveGatherDuration()" style="flex:0 0 auto;">Save</button>
          </div>
        </div>
      </div>

      <div id="panel-scene">
      <div class="section">
        <h2>Scene Settings</h2>
        <div>
          <label>Scene Title</label>
          <input type="text" id="cfgSceneTitle" value="Guildhall">
        </div>
        <div>
          <label>Behavior</label>
          <select id="cfgBehavior">
            <option value="sit">Sit (idle near furniture)</option>
            <option value="wander">Wander (periodic movement)</option>
            <option value="mingle">Mingle (constant movement)</option>
          </select>
        </div>
        <div class="row">
          <div>
            <label>Wander Interval (ms)</label>
            <input type="number" id="cfgWanderInterval" value="15000" min="3000" step="1000">
          </div>
          <div>
            <label>Max Characters</label>
            <input type="number" id="cfgMaxChars" value="12" min="1" max="20">
          </div>
        </div>
        <div class="row">
          <div>
            <label>Sprite Scale</label>
            <input type="number" id="cfgSpriteScale" value="3" min="1" max="6">
          </div>
          <div>
            <label>Walk Speed: <span id="cfgWalkSpeedVal">0.5</span></label>
            <input type="range" id="cfgWalkSpeed" value="0.5" min="0.1" max="8" step="0.1"
              oninput="document.getElementById('cfgWalkSpeedVal').textContent=parseFloat(this.value).toFixed(1)">
          </div>
        </div>
        <div class="row">
          <div>
            <label>Scene Width</label>
            <input type="number" id="cfgSceneW" value="1920" min="640" max="3840" step="10">
          </div>
          <div>
            <label>Scene Height</label>
            <input type="number" id="cfgSceneH" value="1080" min="360" max="2160" step="10">
          </div>
        </div>
        <div class="row">
          <div>
            <label>NPC Interval (ms)</label>
            <input type="number" id="cfgNpcInterval" value="60000" min="5000" step="1000">
          </div>
        </div>
        <div class="row">
          <div>
            <label>NPC Count</label>
            <input type="number" id="cfgNpcCount" value="3" min="0" max="20">
          </div>
          <div>
            <label>Replace Chance (%)</label>
            <input type="number" id="cfgNpcReplace" value="30" min="0" max="100">
          </div>
        </div>
        <div class="row" style="gap:1rem;padding:0.3rem 0;">
          <label class="checkbox-label"><input type="checkbox" id="cfgLabels" checked> Labels</label>
          <label class="checkbox-label"><input type="checkbox" id="cfgNpcEnabled" checked> NPCs</label>
        </div>
        <button class="btn btn-accent" onclick="saveConfig()">Save Settings</button>
      </div>

      <div class="section">
        <h2>Lookup rpg.actor</h2>
        <div>
          <label>Bluesky Handle</label>
          <input type="text" id="lookupHandle" placeholder="name.bsky.social">
        </div>
        <button class="btn btn-accent" onclick="lookupAndJoin()">Resolve &amp; Add</button>
      </div>

      <div class="section">
        <h2>NPCs</h2>
        <div class="row">
          <button class="btn btn-accent" onclick="spawnNpc()">Spawn NPC</button>
          <button class="btn btn-muted" onclick="spawnNpc();spawnNpc();spawnNpc();">Spawn 3</button>
          <button class="btn btn-danger btn-sm" onclick="despawnNpcs()">Despawn All</button>
        </div>
        <div>
          <label>On scene now</label>
          <div id="npcOnScene" class="char-list" style="min-height:1.5rem;"><span style="color:var(--muted);font-size:0.8rem;">None yet - spawn an NPC to see them here</span></div>
        </div>
        <div>
          <label>Blacklist</label>
          <div id="npcBlacklist" class="char-list" style="min-height:1.5rem;"><span style="color:var(--muted);font-size:0.8rem;">Loading...</span></div>
        </div>
      </div>

      <div class="section">
        <h2>Characters in Scene</h2>
        <div class="char-list" id="charList"><span style="color:var(--muted);font-size:0.85rem;">Loading...</span></div>
        <button class="btn btn-danger btn-sm" onclick="clearAll()">Remove All</button>
      </div>
      </div><!-- /panel-scene -->
    </div>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    var CHANNEL = ${JSON.stringify(channel)};
    var API = "/api";

    function toast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg;
      el.classList.add("show");
      setTimeout(function() { el.classList.remove("show"); }, 2000);
    }

    function api(method, path, body) {
      var opts = { method: method, headers: {} };
      if (body) {
        opts.headers["Content-Type"] = "application/json";
        opts.body = JSON.stringify(body);
      }
      return fetch(API + path, opts).then(function(r) { return r.json(); });
    }

    function charItemHtml(imgHtml, label, actionHtml) {
      return '<div class="char-item">'
        + '<div class="char-info">' + imgHtml + '<span>' + escHtmlJs(label) + '</span></div>'
        + actionHtml + '</div>';
    }

    function charImg(url) {
      return url ? '<img src="' + escHtmlJs(url) + '" alt="">' : '';
    }

    function refreshChars() {
      if (document.getElementById("panel-scene").style.display === "none") return;
      api("GET", "/scene/" + CHANNEL).then(function(data) {
        var list = document.getElementById("charList");
        var chars = data.characters || [];
        if (chars.length === 0) {
          list.innerHTML = '<span style="color:var(--muted);font-size:0.85rem;">No characters</span>';
          return;
        }
        list.innerHTML = chars.map(function(ch) {
          var btn = '<button class="btn btn-danger btn-sm" onclick="removeChar(' + escHtmlJs(JSON.stringify(ch.twitchUser)) + ')">Remove</button>';
          return charItemHtml(charImg(ch.spriteUrl), ch.displayName || ch.handle, btn);
        }).join("");
      });
    }

    function lookupAndJoin() {
      var handle = document.getElementById("lookupHandle").value;
      if (!handle) return;
      api("GET", "/character/" + encodeURIComponent(handle)).then(function(data) {
        if (data.error) { toast("Not found: " + handle); return; }
        api("POST", "/test/" + CHANNEL + "/join", {
          name: data.displayName || data.handle,
          handle: data.handle,
          did: data.did,
          spriteUrl: data.spriteUrl
        }).then(function(r) {
          toast(r.ok ? (data.displayName || data.handle) + " joined!" : "Failed");
          refreshChars();
        });
      });
    }

    function spawnNpc() {
      api("POST", "/test/" + CHANNEL + "/npc").then(function(r) {
        if (r.ok) toast("NPC: " + (r.npc || "spawned"));
        else toast("NPC error: " + (r.error || JSON.stringify(r)));
      }).catch(function(e) { toast("NPC failed: " + e.message); });
    }

    function despawnNpcs() {
      api("POST", "/test/" + CHANNEL + "/npc/clear").then(function(r) {
        if (r.ok) toast("NPCs cleared");
        if (r.ok) { sceneNpcs = {}; renderSceneNpcs(); }
      });
    }

    // --- NPC tracking & blacklist --------------------------------------------

    var sceneNpcs = {}; // did → { did, handle, displayName, spriteUrl }

    function renderSceneNpcs() {
      var el = document.getElementById("npcOnScene");
      var keys = Object.keys(sceneNpcs);
      if (keys.length === 0) {
        el.innerHTML = '<span style="color:var(--muted);font-size:0.8rem;">None yet - spawn an NPC to see them here</span>';
        return;
      }
      el.innerHTML = keys.map(function(did) {
        var n = sceneNpcs[did];
        var img = n.spriteUrl ? '<img src="' + escHtmlJs(n.spriteUrl) + '" style="width:32px;height:32px;image-rendering:pixelated;margin-right:0.5rem;border-radius:3px;" alt="">' : '';
        var btn = '<button class="btn btn-danger btn-sm" onclick="blacklistNpc(' + escHtmlJs(JSON.stringify(did)) + ',' + escHtmlJs(JSON.stringify(n.handle || '')) + ')">Block</button>';
        return charItemHtml(img, n.displayName || n.handle || did.slice(0, 16), btn);
      }).join("");
    }

    function loadBlacklist() {
      api("GET", "/npc/" + CHANNEL + "/blacklist").then(function(list) {
        var el = document.getElementById("npcBlacklist");
        if (!list || list.length === 0) {
          el.innerHTML = '<span style="color:var(--muted);font-size:0.8rem;">No blocked NPCs</span>';
          return;
        }
        el.innerHTML = list.map(function(entry) {
          var label = entry.handle || entry.did.slice(0, 20);
          return '<div class="char-item">'
            + '<span style="font-size:0.8rem;">' + escHtmlJs(label) + '</span>'
            + '<button class="btn btn-muted btn-sm" onclick="unblockNpc(' + escHtmlJs(JSON.stringify(entry.did)) + ')">Unblock</button>'
            + '</div>';
        }).join("");
      });
    }

    function blacklistNpc(did, handle) {
      api("POST", "/npc/" + CHANNEL + "/blacklist", { did: did, handle: handle }).then(function(r) {
        if (r.ok) { toast("NPC blocked"); delete sceneNpcs[did]; renderSceneNpcs(); loadBlacklist(); }
      });
    }

    function unblockNpc(did) {
      api("DELETE", "/npc/" + CHANNEL + "/blacklist/" + encodeURIComponent(did)).then(function(r) {
        if (r.ok) { toast("NPC unblocked"); loadBlacklist(); }
      });
    }

    function escHtmlJs(s) {
      return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    }

    function removeChar(twitchUser) {
      api("POST", "/test/" + CHANNEL + "/remove", { twitchUser: twitchUser }).then(function() {
        refreshChars();
      });
    }

    // --- Encounter control ----------------------------------------------------

    function drColor(dr) {
      if (dr <= 5)  return "#4caf50";
      if (dr <= 10) return "#8bc34a";
      if (dr <= 15) return "#ffeb3b";
      if (dr <= 20) return "#ff9800";
      if (dr <= 25) return "#f44336";
      return "#ce93d8";
    }

    var adminPartySummary = null;
    var adminPartySummaryLoadedAt = 0;

    function loadAdminPartySummary() {
      if (Date.now() - adminPartySummaryLoadedAt < 30000) return;
      adminPartySummaryLoadedAt = Date.now();
      fetch(API + "/party-summary/" + CHANNEL)
        .then(function(r) { return r.json(); })
        .then(function(data) {
          adminPartySummary = data;
          var panel = document.getElementById("adminPartyPanel");
          if (!panel) return;
          panel.style.display = "";
          document.getElementById("btnUsePDr").style.display = "";
          document.getElementById("adminPartyCount").textContent = data.playerCount + " player" + (data.playerCount !== 1 ? "s" : "") + " in scene";
          document.getElementById("adminPartyLevels").textContent = data.playerCount > 0
            ? "Lv " + data.minLevel + "–" + data.maxLevel + " (med: " + data.medianLevel + ")"
            : "No players";
          var sdrEl = document.getElementById("adminPartySdr");
          var sdrColor = drColor(data.suggestedDr);
          sdrEl.textContent = "Suggested DR: " + data.suggestedDr;
          sdrEl.style.color = sdrColor;
          sdrEl.style.borderColor = sdrColor + "66";
          var histEl = document.getElementById("adminPartyHistory");
          histEl.innerHTML = (data.recentEncounters || []).slice(0, 5).map(function(e) {
            var wl = e.victory ? '<span class="wl w">W</span>' : '<span class="wl l">L</span>';
            return '<span class="admin-hist-badge">' + escHtmlJs(e.monsterName) + ' DR' + e.monsterDr + wl + '</span>';
          }).join('');
        })
        .catch(function() {});
    }

    var currentMonsters = null; // array of monster objects set after preview
    var selectedCount = 1;
    var gatherInterval = null;
    var gatherEndsAt = 0;
    var gatherFighterCount = 0;
    var adminSSE = null;

    function connectAdminSSE() {
      if (adminSSE && adminSSE.readyState !== EventSource.CLOSED) return;
      adminSSE = new EventSource(API + "/scene/" + CHANNEL + "/stream");
      adminSSE.addEventListener("npc", function(e) {
        var data = JSON.parse(e.data);
        var ch = data.character;
        if (ch && ch.did) {
          sceneNpcs[ch.did] = { did: ch.did, handle: ch.handle || "", displayName: ch.displayName || null, spriteUrl: ch.spriteUrl || null };
          renderSceneNpcs();
        }
      });
      adminSSE.addEventListener("npc_clear", function() {
        sceneNpcs = {};
        renderSceneNpcs();
      });
      adminSSE.addEventListener("fight_join", function() {
        gatherFighterCount++;
        updateGatherStatus();
      });
      adminSSE.addEventListener("encounter", function() {
        clearGatherUI();
        toast("⚔ Battle started!");
      });
      adminSSE.addEventListener("encounter_cancelled", function() {
        clearGatherUI();
        toast("No fighters - encounter cancelled");
      });
    }

    function setCount(el) {
      selectedCount = parseInt(el.dataset.count);
      document.querySelectorAll('.count-btn').forEach(function(b) { b.classList.remove('active'); });
      el.classList.add('active');
    }

    function setPreviewLoading() {
      document.getElementById("encounterResult").innerHTML = '<span style="color:var(--muted)">Loading...</span>';
      document.getElementById("btnLaunchGather").style.display = "none";
      currentMonsters = null;
    }

    function setPreviewMonsters(monsters) {
      currentMonsters = monsters;
      showEncounterInfo(monsters);
      document.getElementById("btnLaunchGather").style.display = "";
    }

    function setPreviewError(msg) {
      document.getElementById("encounterResult").innerHTML = '<span style="color:var(--danger)">' + escHtmlJs(msg) + '</span>';
    }

    function drFilterParams() {
      var minDr = document.getElementById("minDr").value;
      var maxDr = document.getElementById("maxDr").value;
      var q = "";
      if (minDr) q += "&min_dr=" + parseInt(minDr);
      if (maxDr) q += "&max_dr=" + parseInt(maxDr);
      return q;
    }

    function usePartyDr() {
      if (!adminPartySummary) return;
      var sdr = adminPartySummary.suggestedDr;
      document.getElementById("minDr").value = Math.max(1, sdr - 3);
      document.getElementById("maxDr").value = sdr + 3;
    }

    function previewRandomMonster() {
      var base = document.getElementById("monsterApi").value;
      setPreviewLoading();
      var qs = "count=" + selectedCount;
      var minDr = document.getElementById("minDr").value;
      var maxDr = document.getElementById("maxDr").value;
      if (minDr) qs += "&min_dr=" + parseInt(minDr);
      if (maxDr) qs += "&max_dr=" + parseInt(maxDr);
      fetch(base + "/api/v2/encounters?" + qs)
        .then(function(r) { return r.json(); })
        .then(function(data) {
          var monsters = data.monsters;
          if (!monsters || monsters.length === 0) { setPreviewError("No monsters found in DR range"); return; }
          setPreviewMonsters(monsters);
        })
        .catch(function(e) { setPreviewError(e.message); });
    }

    function previewMonsterById() {
      var base = document.getElementById("monsterApi").value;
      var id = document.getElementById("monsterId").value;
      if (!id) { toast("Enter a monster ID first"); return; }
      setPreviewLoading();
      fetch(base + "/api/v2/monsters/" + id)
        .then(function(r) { return r.json(); })
        .then(function(m) {
          if (!m || m.error) { setPreviewError("Monster not found"); return; }
          setPreviewMonsters([m]);
        })
        .catch(function(e) { setPreviewError(e.message); });
    }

    function launchGather() {
      var base = document.getElementById("monsterApi").value;
      var body = { apiBase: base, count: selectedCount };
      if (currentMonsters && currentMonsters.length > 0) {
        body.monsterIds = currentMonsters.map(function(m) { return m.id; });
      }
      document.getElementById("btnLaunchGather").style.display = "none";
      api("POST", "/test/" + CHANNEL + "/encounter", body).then(function(r) {
        if (!r.ok) {
          toast("Error: " + (r.error || "failed"));
          document.getElementById("btnLaunchGather").style.display = "";
          return;
        }
        var names = Array.isArray(r.monsters) ? r.monsters.join(", ") : (r.monster || "?");
        var secs = parseInt(document.getElementById("cfgGatherDuration").value) || 30;
        gatherEndsAt = Date.now() + secs * 1000;
        gatherFighterCount = 0;
        document.getElementById("gatherStatus").style.display = "";
        clearInterval(gatherInterval);
        gatherInterval = setInterval(updateGatherStatus, 500);
        updateGatherStatus();
        toast("⚔ Encounter launched: " + names);
      });
    }

    function updateGatherStatus() {
      var remaining = Math.max(0, Math.ceil((gatherEndsAt - Date.now()) / 1000));
      document.getElementById("gatherCountdown").textContent = remaining + "s";
      document.getElementById("gatherFighters").textContent =
        gatherFighterCount + " fighter" + (gatherFighterCount !== 1 ? "s" : "") + " ready";
      if (remaining === 0) clearInterval(gatherInterval);
    }

    function clearGatherUI() {
      clearInterval(gatherInterval);
      gatherInterval = null;
      gatherEndsAt = 0;
      gatherFighterCount = 0;
      document.getElementById("gatherStatus").style.display = "none";
      if (currentMonsters) document.getElementById("btnLaunchGather").style.display = "";
    }

    function cancelGather() {
      api("POST", "/test/" + CHANNEL + "/gather/cancel", {}).then(function(r) {
        toast(r.ok ? "Gather cancelled" : "No active gather");
        if (r.ok) clearGatherUI();
      });
    }

    function saveGatherDuration() {
      var secs = parseInt(document.getElementById("cfgGatherDuration").value) || 30;
      api("PUT", "/config/" + CHANNEL, { gather_duration_ms: secs * 1000 }).then(function(r) {
        toast(r.ok ? "Gather duration saved" : "Error saving");
      });
    }

    function clearAll() {
      api("POST", "/test/" + CHANNEL + "/clear").then(function(r) {
        toast("Cleared " + (r.removed || 0) + " characters");
        refreshChars();
      });
    }

    // Tab switching - tab name comes from the button's data-tab attribute
    function switchTab(el) {
      var tab = el.dataset.tab;
      document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
      el.classList.add('active');
      // scene iframe stays visible for both scene and encounter tabs
      document.getElementById('frame-scene').style.display = (tab === 'scene' || tab === 'encounter') ? '' : 'none';
      document.getElementById('frame-editor').style.display = tab === 'editor' ? '' : 'none';
      document.getElementById('panel-scene').style.display = tab === 'scene' ? '' : 'none';
      document.getElementById('panel-encounter').style.display = tab === 'encounter' ? '' : 'none';
      document.getElementById('panel-editor').style.display = tab === 'editor' ? '' : 'none';
      if (tab === 'editor') initEditor();
      if (tab === 'encounter') { connectAdminSSE(); loadAdminPartySummary(); }
    }

    function showEncounterInfo(monsters) {
      var base = document.getElementById("monsterApi").value;

      function stat(label, val) {
        return '<div class="m-stat"><span class="m-label">' + label + '</span><span>' + val + '</span></div>';
      }

      var html = monsters.map(function(m) {
        var r = m.rmmz || {};
        var meta = m.meta || {};
        var name = escHtmlJs(m.name);
        var spriteHtml = m.sprites && m.sprites.battle
          ? '<img class="m-sprite" src="' + escHtmlJs(base + m.sprites.battle) + '" alt="' + name + '">'
          : '';
        var drHtml = '';
        if (m.dr) {
          var color = drColor(m.dr);
          var drBadge = '<span class="m-dr-badge" style="color:' + color + ';border-color:' + color + '66">DR ' + m.dr + '</span>';
          var matchHtml = '';
          if (adminPartySummary && adminPartySummary.playerCount > 0) {
            var diff = m.dr - adminPartySummary.suggestedDr;
            var diffLabel, mc;
            if (diff >= 8)       { diffLabel = 'Deadly';        mc = '#f44336'; }
            else if (diff >= 3)  { diffLabel = 'Challenging';   mc = '#ff9800'; }
            else if (diff >= -3) { diffLabel = 'Perfect match'; mc = '#4caf50'; }
            else                 { diffLabel = 'Too easy';      mc = '#3498db'; }
            matchHtml = '<span class="m-dr-match" style="color:' + mc + ';border-color:' + mc + '66">' + diffLabel + '</span>';
          }
          drHtml = '<div class="m-dr-row">' + drBadge + matchHtml + '</div>';
        }
        var statsHtml = [
          stat('Level', r.level || 1),
          stat('HP', (r.hp || 0) + ' / ' + (r.maxHp || 0)),
          stat('ATK', r.atk || 0), stat('DEF', r.def || 0),
          stat('AGI', r.agi || 0),
          stat('Gold', meta.gold || 0),
          stat('XP', r.xp || 0),
        ].join('');
        return '<div class="panel encounter-info" style="margin-bottom:0.4rem;">'
          + '<div class="m-name">' + name + '</div>'
          + spriteHtml + drHtml + statsHtml
          + '</div>';
      }).join('');

      document.getElementById("encounterResult").innerHTML = html;
    }

    // Scene config
    function loadConfig() {
      api("GET", "/config/" + CHANNEL).then(function(cfg) {
        document.getElementById("cfgSceneTitle").value = cfg.scene_title != null ? cfg.scene_title : "Guildhall";
        document.getElementById("cfgBehavior").value = cfg.behavior || "sit";
        document.getElementById("cfgWanderInterval").value = cfg.wander_interval_ms || 15000;
        document.getElementById("cfgMaxChars").value = cfg.max_characters || 12;
        document.getElementById("cfgSpriteScale").value = cfg.sprite_scale || 3;
        var ws = cfg.walk_speed != null ? cfg.walk_speed : 0.5;
        document.getElementById("cfgWalkSpeed").value = ws;
        document.getElementById("cfgWalkSpeedVal").textContent = ws;
        document.getElementById("cfgNpcInterval").value = cfg.npc_interval_ms || 60000;
        document.getElementById("cfgLabels").checked = cfg.show_labels !== 0;
        document.getElementById("cfgNpcEnabled").checked = cfg.npc_enabled !== 0;
        document.getElementById("cfgNpcCount").value = cfg.npc_count || 3;
        document.getElementById("cfgNpcReplace").value = cfg.npc_replace_chance || 30;
        document.getElementById("cfgSceneW").value = cfg.scene_width || 1920;
        document.getElementById("cfgSceneH").value = cfg.scene_height || 1080;
        document.getElementById("cfgGatherDuration").value = Math.round((cfg.gather_duration_ms || 30000) / 1000);
      });
    }

    function saveConfig() {
      var body = {
        scene_title: document.getElementById("cfgSceneTitle").value,
        behavior: document.getElementById("cfgBehavior").value,
        wander_interval_ms: parseInt(document.getElementById("cfgWanderInterval").value),
        max_characters: parseInt(document.getElementById("cfgMaxChars").value),
        sprite_scale: parseInt(document.getElementById("cfgSpriteScale").value),
        walk_speed: parseFloat(document.getElementById("cfgWalkSpeed").value),
        npc_interval_ms: parseInt(document.getElementById("cfgNpcInterval").value),
        show_labels: document.getElementById("cfgLabels").checked,
        npc_enabled: document.getElementById("cfgNpcEnabled").checked,
        npc_count: parseInt(document.getElementById("cfgNpcCount").value),
        npc_replace_chance: parseInt(document.getElementById("cfgNpcReplace").value),
        scene_width: parseInt(document.getElementById("cfgSceneW").value),
        scene_height: parseInt(document.getElementById("cfgSceneH").value),
      };
      api("PUT", "/config/" + CHANNEL, body).then(function(r) {
        toast(r.ok ? "Settings saved!" : "Error: " + (r.error || "failed"));
      });
    }

    refreshChars();
    loadConfig();
    loadBlacklist();
    connectAdminSSE();
    loadAdminPartySummary();
    setInterval(refreshChars, 5000);

    // --- Scene Editor --------------------------------------------------
    var EW = ${cfg.scene_width || 1920}, EH = ${cfg.scene_height || 1080};
    var editorCanvas, editorCtx, editorScale = 1;
    var editorItems = [], selectedId = null, dragItem = null, dragOffX = 0, dragOffY = 0;
    var editorInited = false;
    var customImgCache = {};
    var editorLibrary = [];
    var libEditingId = null;
    var libCurrentSpriteKey = null;
    var libSitDirection = null;
    var libSeats = [];        // [{dx, dy, dir}] - slots being edited
    var libSelectedSeat = -1;
    var _seatDragIdx = -1;
    var _refCharImg = null;   // reference humanoid sprite for seat editor
    var _seatCharScale = 3;   // preview character scale (mirrors scene sprite_scale)
    var SEAT_PX = 400;        // canvas resolution (px)
    var SEAT_WIN = 0.2;       // scene fraction visible across whole canvas

    function sSeatToPx(d) { return SEAT_PX / 2 + d * SEAT_PX / SEAT_WIN; }
    function sPxToSeat(p) { return (p - SEAT_PX / 2) * SEAT_WIN / SEAT_PX; }
    function getLibItemScale() { return parseFloat(document.getElementById("libScale").value) || 1; }

    var _campfireThumbImg = new Image();
    _campfireThumbImg.onload = function() { if (editorInited) buildLibraryGrid(); };
    _campfireThumbImg.src = "/assets/campfire.png";

    var DRAW_FN = {
      stool: function(c,x,y,s) {
        c.fillStyle="#8B5E3C"; c.beginPath(); c.arc(x,y,12*s,0,Math.PI*2); c.fill();
        c.fillStyle="#6B4226"; c.beginPath(); c.arc(x,y,8*s,0,Math.PI*2); c.fill();
      },
      bench: function(c,x,y,s) {
        var w=48*s,h=18*s; c.fillStyle="#8B5E3C"; c.fillRect(x-w/2,y-h/2,w,h);
        c.fillStyle="#6B4226"; c.fillRect(x-w/2+3*s,y-h/2+3*s,w-6*s,h-6*s);
      },
      barrel: function(c,x,y,s) {
        var w=28*s,h=32*s; c.fillStyle="#A0703C"; c.fillRect(x-w/2,y-h/2,w,h);
        c.fillStyle="#5C3A1E"; c.fillRect(x-w/2,y-h/2+4*s,w,3*s); c.fillRect(x-w/2,y+h/2-7*s,w,3*s);
      },
      table: function(c,x,y,s) {
        var w=56*s,h=28*s; c.fillStyle="#5C3A1E"; c.fillRect(x-w/2,y-h/2,w,h);
        c.fillStyle="#7A4F2B"; c.fillRect(x-w/2+2*s,y-h/2+2*s,w-4*s,h-4*s);
      },
      torch: function(c,x,y,s) {
        c.save(); var g=c.createRadialGradient(x,y-8*s,2*s,x,y-8*s,16*s);
        g.addColorStop(0,"rgba(255,150,50,0.4)"); g.addColorStop(1,"rgba(255,100,20,0)");
        c.fillStyle=g; c.fillRect(x-20*s,y-28*s,40*s,40*s);
        c.fillStyle="#5C3A1E"; c.fillRect(x-2*s,y-4*s,4*s,16*s);
        c.fillStyle="#FF8C00"; c.beginPath(); c.arc(x,y-8*s,5*s,0,Math.PI*2); c.fill(); c.restore();
      },
      banner: function(c,x,y,s) {
        c.fillStyle="#5C3A1E"; c.fillRect(x-2*s,y-24*s,4*s,48*s);
        c.fillStyle="#7C5CBF"; c.fillRect(x+2*s,y-22*s,16*s,24*s);
        c.beginPath(); c.moveTo(x+2*s,y+2*s); c.lineTo(x+18*s,y+2*s); c.lineTo(x+10*s,y+10*s); c.closePath(); c.fill();
      },
      campfire: function(c,x,y,s) {
        var sz=192*s, half=sz/2;
        var g=c.createRadialGradient(x,y-half*0.4,4*s,x,y-half*0.4,half*1.2);
        g.addColorStop(0,"rgba(255,150,50,0.4)"); g.addColorStop(1,"rgba(255,50,0,0)");
        c.fillStyle=g; c.fillRect(x-half*1.3,y-sz,half*2.6,sz*1.1);
        if (_campfireThumbImg.complete && _campfireThumbImg.naturalWidth > 0) {
          c.drawImage(_campfireThumbImg,0,0,640,640,x-half,y-sz+half*0.3,sz,sz);
        } else {
          c.fillStyle="#FF8C00"; c.beginPath(); c.arc(x,y-half*0.8,half*0.5,0,Math.PI*2); c.fill();
        }
      }
    };

    function drawEditorItem(ctx, item) {
      var px = item.x * EW, py = item.y * EH, s = item.scale || 1;
      var key = item.sprite_key;
      if (key.startsWith("builtin:")) key = key.slice(8);
      if (key.startsWith("custom:")) {
        var fn = key.replace("custom:","");
        var url = "/uploads/" + CHANNEL + "/" + fn;
        var img = customImgCache[url];
        if (!img) { img = new Image(); img.src = url; img.onload = renderEditor; customImgCache[url] = img; }
        if (img.complete && img.naturalWidth) {
          var w = img.naturalWidth * s, h = img.naturalHeight * s;
          ctx.drawImage(img, px - w/2, py - h/2, w, h);
        }
      } else if (DRAW_FN[key]) {
        DRAW_FN[key](ctx, px, py, s);
      }
      // Seat attraction radius indicator
      if (item.is_seat) {
        var rad = (item.radius || 0.05) * EW * s;
        ctx.strokeStyle = "rgba(124,92,191,0.4)"; ctx.lineWidth = 1; ctx.setLineDash([4,4]);
        ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        // Seat dots - show actual slot positions if seats_json is defined
        ctx.fillStyle = "rgba(124,92,191,0.6)";
        var seatDots = null;
        if (item.seats_json) {
          try { seatDots = JSON.parse(item.seats_json); } catch(e) { seatDots = null; }
        }
        if (seatDots && seatDots.length > 0) {
          for (var si = 0; si < seatDots.length; si++) {
            var spx = px + seatDots[si].dx * EW * s;
            var spy = py + seatDots[si].dy * EW * s;
            ctx.beginPath(); ctx.arc(spx, spy, 4, 0, Math.PI * 2); ctx.fill();
          }
        } else {
          ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Selection highlight
      if (item.id === selectedId) {
        ctx.strokeStyle = "#7c5cbf"; ctx.lineWidth = 2; ctx.setLineDash([4,4]);
        ctx.strokeRect(px - 30*s, py - 30*s, 60*s, 60*s);
        ctx.setLineDash([]);
      }
    }

    function renderEditor() {
      if (!editorCtx) return;
      var c = editorCtx;
      c.clearRect(0, 0, EW, EH);
      // Ground line
      var gy = EH * ${cfg.ground_y || 0.82};
      c.strokeStyle = "rgba(255,255,255,0.15)"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, gy); c.lineTo(EW, gy); c.stroke();
      // Bonfire marker
      c.fillStyle = "rgba(255,150,50,0.3)";
      c.beginPath(); c.arc(EW/2, gy, 30, 0, Math.PI*2); c.fill();
      c.fillStyle = "rgba(255,255,255,0.4)"; c.font = "14px system-ui"; c.textAlign = "center";
      c.fillText("Bonfire", EW/2, gy + 50);

      if (editorLayers.length > 0) {
        // Render layer by layer so the editor matches the scene
        var sortedLayers = editorLayers.slice().sort(function(a, b) { return a.sort_order - b.sort_order; });
        for (var li = 0; li < sortedLayers.length; li++) {
          var lyr = sortedLayers[li];
          if (lyr.is_special) {
            // Draw a subtle characters-layer indicator across the canvas
            c.save();
            c.strokeStyle = "rgba(124,92,191,0.35)"; c.lineWidth = 2; c.setLineDash([10,6]);
            c.beginPath(); c.moveTo(0, gy - 90); c.lineTo(EW, gy - 90); c.stroke();
            c.setLineDash([]);
            c.fillStyle = "rgba(124,92,191,0.5)"; c.font = "12px system-ui"; c.textAlign = "left";
            c.fillText("▲ " + lyr.name + " layer", 12, gy - 95);
            c.restore();
          } else {
            var layerItems = editorItems.filter(function(it) { return it.layer_id === lyr.id; });
            for (var i = 0; i < layerItems.length; i++) drawEditorItem(c, layerItems[i]);
          }
        }
        // Orphaned items (no layer_id) rendered last
        var orphans = editorItems.filter(function(it) { return it.layer_id == null; });
        for (var oi = 0; oi < orphans.length; oi++) drawEditorItem(c, orphans[oi]);
      } else {
        // No layers loaded yet - fallback sort by z_index
        var fallback = editorItems.slice().sort(function(a,b) { return (a.z_index||0)-(b.z_index||0); });
        for (var fi = 0; fi < fallback.length; fi++) drawEditorItem(c, fallback[fi]);
      }
    }

    function sizeEditor() {
      var cont = document.getElementById("frame-editor");
      if (!cont) return;
      var cw = cont.clientWidth, ch = cont.clientHeight;
      var aspect = EW / EH;
      var w, h;
      if (cw / ch > aspect) { h = ch; w = h * aspect; } else { w = cw; h = w / aspect; }
      editorCanvas.style.width = w + "px";
      editorCanvas.style.height = h + "px";
      editorCanvas.width = EW;
      editorCanvas.height = EH;
      editorScale = EW / w;
      renderEditor();
    }

    function canvasCoords(e) {
      var r = editorCanvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * editorScale / EW, y: (e.clientY - r.top) * editorScale / EH };
    }

    function hitTest(fx, fy) {
      for (var i = editorItems.length - 1; i >= 0; i--) {
        var it = editorItems[i], s = it.scale || 1, r = 30 * s / EW;
        if (Math.abs(fx - it.x) < r * 2 && Math.abs(fy - it.y) < r * 2) return it;
      }
      return null;
    }

    function selectItem(id) {
      selectedId = id;
      if (id && editorCanvas) editorCanvas.focus();
      var panel = document.getElementById("propPanel");
      if (!id) { panel.style.display = "none"; renderEditor(); return; }
      var item = editorItems.find(function(i) { return i.id === id; });
      if (!item) { panel.style.display = "none"; return; }
      panel.style.display = "";
      document.getElementById("propScale").value = item.scale || 1;
      document.getElementById("propScaleVal").textContent = (item.scale || 1).toFixed(1);
      document.getElementById("propSeat").checked = !!item.is_seat;
      document.getElementById("propRadius").value = item.radius || 0.05;
      document.getElementById("propRadiusVal").textContent = (item.radius || 0.05).toFixed(2);
      document.getElementById("propRadiusRow").style.display = item.is_seat ? "" : "none";
      document.getElementById("propDirectionRow").style.display = item.is_seat ? "" : "none";
      highlightDirButton(item.sit_direction);
      // Animation controls (only for custom sprites)
      var isCustom = item.sprite_key && item.sprite_key.startsWith("custom:");
      document.getElementById("propAnimSection").style.display = isCustom ? "" : "none";
      if (isCustom) {
        document.getElementById("propAnimCols").value = item.anim_cols || 0;
        document.getElementById("propAnimRow").value = item.anim_row || 0;
        document.getElementById("propAnimFW").value = item.anim_frame_width || 0;
        document.getElementById("propAnimFH").value = item.anim_frame_height || 0;
        document.getElementById("propAnimSpeed").value = item.anim_speed || 150;
      }
      // Set layer dropdown
      updateLayerDropdown();
      if (item.layer_id != null) document.getElementById("propLayer").value = item.layer_id;
      renderEditor();
    }

    function updateProp() {
      if (!selectedId) return;
      var s = parseFloat(document.getElementById("propScale").value);
      var seat = document.getElementById("propSeat").checked;
      var rad = parseFloat(document.getElementById("propRadius").value);
      document.getElementById("propScaleVal").textContent = s.toFixed(1);
      document.getElementById("propRadiusVal").textContent = rad.toFixed(2);
      document.getElementById("propRadiusRow").style.display = seat ? "" : "none";
      document.getElementById("propDirectionRow").style.display = seat ? "" : "none";
      api("PUT", "/furniture/" + CHANNEL + "/" + selectedId, { scale: s, is_seat: seat, radius: rad }).then(loadEditorItems);
    }

    function updateAnimProp() {
      if (!selectedId) return;
      var cols = parseInt(document.getElementById("propAnimCols").value) || 0;
      var row = parseInt(document.getElementById("propAnimRow").value) || 0;
      var fw = parseInt(document.getElementById("propAnimFW").value) || 0;
      var fh = parseInt(document.getElementById("propAnimFH").value) || 0;
      var speed = parseInt(document.getElementById("propAnimSpeed").value) || 150;
      api("PUT", "/furniture/" + CHANNEL + "/" + selectedId, {
        anim_cols: cols > 0 ? cols : null,
        anim_row: row,
        anim_frame_width: fw > 0 ? fw : null,
        anim_frame_height: fh > 0 ? fh : null,
        anim_speed: speed,
      }).then(loadEditorItems);
    }

    function setSitDirection(dir) {
      if (!selectedId) return;
      api("PUT", "/furniture/" + CHANNEL + "/" + selectedId, { sit_direction: dir }).then(function() {
        highlightDirButton(dir);
        loadEditorItems();
      });
    }

    function highlightDirButton(dir) {
      var btns = document.querySelectorAll(".sit-dir-btn");
      for (var i = 0; i < btns.length; i++) {
        var btnDir = btns[i].getAttribute("data-dir");
        var active = (dir == null && btnDir === "") || (dir != null && btnDir === String(dir));
        btns[i].style.background = active ? "var(--accent)" : "";
        btns[i].style.color = "";
      }
    }

    function deleteSelected() {
      if (!selectedId) return;
      api("DELETE", "/furniture/" + CHANNEL + "/" + selectedId).then(function() {
        selectedId = null;
        document.getElementById("propPanel").style.display = "none";
        loadEditorItems();
      });
    }

    function loadEditorItems() {
      api("GET", "/furniture/" + CHANNEL).then(function(items) {
        editorItems = items;
        refreshPlacedList();
        renderEditor();
      });
    }

    function refreshPlacedList() {
      var el = document.getElementById("placedList");
      if (editorItems.length === 0) { el.innerHTML = "None"; return; }
      el.innerHTML = editorItems.map(function(it) {
        var name = it.sprite_key.startsWith("custom:") ? "Custom" : it.sprite_key;
        var seat = it.is_seat ? " (seat)" : "";
        var layer = editorLayers.find(function(l) { return l.id === it.layer_id; });
        var layerTag = layer ? ' <span style="font-size:0.7rem;color:var(--muted);">[' + escHtmlJs(layer.name) + ']</span>' : '';
        return '<div style="display:flex;justify-content:space-between;padding:2px 0;align-items:center;">'
          + '<span>' + escHtmlJs(name) + escHtmlJs(seat) + layerTag + '</span>'
          + '<button class="btn btn-danger btn-sm" onclick="api(\\'DELETE\\',\\'/furniture/' + CHANNEL + '/' + it.id + '\\').then(loadEditorItems)" style="padding:1px 6px;font-size:0.7rem;">x</button>'
          + '</div>';
      }).join("");
    }

    function addFromLibrary(libItem) {
      var body = {
        sprite_key: libItem.sprite_key,
        x: 0.5,
        y: 0.75,
        is_seat: libItem.is_seat,
        radius: libItem.radius,
        sit_direction: libItem.sit_direction,
        scale: libItem.default_scale,
        seats_json: libItem.seats_json || null,
      };
      var bgLayer = editorLayers.find(function(l) { return !l.is_special; });
      if (bgLayer) body.layer_id = bgLayer.id;
      api("POST", "/furniture/" + CHANNEL, body).then(loadEditorItems);
    }

    function uploadSprite() {
      var input = document.getElementById("furnitureUpload");
      if (!input.files || !input.files[0]) return;
      var fd = new FormData();
      fd.append("file", input.files[0]);
      fetch(API + "/furniture/" + CHANNEL + "/upload", { method: "POST", body: fd })
        .then(function(r) { return r.json(); })
        .then(function(r) {
          if (!r.ok) { toast("Upload failed: " + (r.error || "")); return; }
          var uploadBody = { sprite_key: r.sprite_key, x: 0.5, y: 0.75, scale: 1, is_seat: false };
          var bgLayer = editorLayers.find(function(l) { return !l.is_special; });
          if (bgLayer) uploadBody.layer_id = bgLayer.id;
          api("POST", "/furniture/" + CHANNEL, uploadBody).then(loadEditorItems);
          toast("Uploaded & placed!");
        });
    }

    function drawLibTilePreview(cv, spriteKey) {
      var tc = cv.getContext("2d");
      tc.clearRect(0, 0, 64, 64);
      var key = spriteKey;
      if (key.startsWith("builtin:")) key = key.slice(8);
      if (key.startsWith("custom:")) {
        var fn = key.replace("custom:", "");
        var url = "/uploads/" + CHANNEL + "/" + fn;
        var img = customImgCache[url];
        if (!img) { img = new Image(); img.src = url; img.onload = function() { buildLibraryGrid(); }; customImgCache[url] = img; }
        if (img.complete && img.naturalWidth > 0) {
          var sz = Math.min(img.naturalWidth, img.naturalHeight, 48);
          tc.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 32 - sz/2, 36 - sz/2, sz, sz);
        }
      } else if (DRAW_FN[key]) {
        DRAW_FN[key](tc, 32, 36, key === "campfire" ? 32/192 : 1);
      }
    }

    function buildLibraryGrid() {
      var el = document.getElementById("furnitureLibrary");
      el.innerHTML = "";
      editorLibrary.forEach(function(lib) {
        var tile = document.createElement("div");
        tile.className = "lib-tile";
        tile.onclick = function() { addFromLibrary(lib); };
        var cv = document.createElement("canvas");
        cv.width = 64; cv.height = 64; cv.style.width = "48px"; cv.style.height = "48px"; cv.style.imageRendering = "pixelated";
        drawLibTilePreview(cv, lib.sprite_key);
        tile.appendChild(cv);
        var lbl = document.createElement("span");
        lbl.textContent = lib.name + (lib.is_seat ? " ✦" : "");
        tile.appendChild(lbl);
        var editBtn = document.createElement("button");
        editBtn.className = "edit-btn";
        editBtn.title = "Edit";
        editBtn.textContent = "✎";
        editBtn.onclick = function(e) { e.stopPropagation(); openLibraryEditor(lib); };
        tile.appendChild(editBtn);
        if (lib.key === "campfire") {
          tile.title = "Tip: disable Bonfire in Scene Settings if you place this to avoid double-rendering";
        }
        el.appendChild(tile);
      });
    }

    function loadLibrary() {
      api("GET", "/library/" + CHANNEL).then(function(items) {
        editorLibrary = items;
        buildLibraryGrid();
      });
    }

    // --- Library item editor -------------------------------------------

    function openLibraryEditor(lib) {
      libEditingId = lib ? lib.id : null;
      libCurrentSpriteKey = lib ? lib.sprite_key : "builtin:stool";
      libSitDirection = lib ? lib.sit_direction : null;

      document.getElementById("libEditorTitle").textContent = lib ? "Edit: " + lib.name : "New Item";
      document.getElementById("libName").value = lib ? lib.name : "";
      document.getElementById("libScale").value = lib ? lib.default_scale : 1;
      document.getElementById("libIsSeat").checked = lib ? !!lib.is_seat : false;
      document.getElementById("libRadius").value = lib ? lib.radius : 0.05;
      document.getElementById("libRadiusVal").textContent = lib ? lib.radius.toFixed(3) : "0.050";
      document.getElementById("libSpriteKey").textContent = libCurrentSpriteKey;
      document.getElementById("libResetBtn").style.display = (lib && lib.is_builtin) ? "" : "none";
      document.getElementById("libDeleteBtn").style.display = (lib && !lib.is_builtin) ? "" : "none";
      libSeats = [];
      if (lib && lib.seats_json) { try { libSeats = JSON.parse(lib.seats_json); } catch(e) {} }
      libSelectedSeat = -1;
      toggleLibSeatOptions();
      updateLibDirPicker();
      refreshLibPreview();
      document.getElementById("libraryEditorPanel").style.display = "";
      if (lib && lib.is_seat) { initSeatEditorCanvas(); renderSeatEditor(); renderSeatSlotList(); }
    }

    function closeLibraryEditor() {
      document.getElementById("libraryEditorPanel").style.display = "none";
      libEditingId = null;
    }

    function toggleLibSeatOptions() {
      var isSeat = document.getElementById("libIsSeat").checked;
      document.getElementById("libSeatOptions").style.display = isSeat ? "" : "none";
      if (isSeat) { initSeatEditorCanvas(); renderSeatEditor(); renderSeatSlotList(); }
    }
    document.getElementById("libIsSeat").addEventListener("change", toggleLibSeatOptions);
    document.getElementById("libRadius").addEventListener("input", function() {
      document.getElementById("libRadiusVal").textContent = parseFloat(this.value).toFixed(3);
    });

    document.querySelectorAll(".dir-btn").forEach(function(btn) {
      btn.addEventListener("click", function() {
        var d = parseInt(this.dataset.dir);
        libSitDirection = d === -1 ? null : d;
        updateLibDirPicker();
      });
    });

    function updateLibDirPicker() {
      document.querySelectorAll(".dir-btn").forEach(function(btn) {
        var d = parseInt(btn.dataset.dir);
        var active = (d === -1 && libSitDirection === null) || (d !== -1 && d === libSitDirection);
        btn.classList.toggle("active", active);
      });
    }

    function refreshLibPreview() {
      var cv = document.getElementById("libPreviewCanvas");
      var tc = cv.getContext("2d");
      tc.clearRect(0, 0, 48, 48);
      var key = libCurrentSpriteKey || "";
      if (key.startsWith("builtin:")) key = key.slice(8);
      if (key.startsWith("custom:")) {
        var fn = key.replace("custom:", "");
        var url = "/uploads/" + CHANNEL + "/" + fn;
        var img = customImgCache[url];
        if (!img) { img = new Image(); img.src = url; img.onload = refreshLibPreview; customImgCache[url] = img; }
        if (img.complete && img.naturalWidth > 0) {
          var sz = Math.min(img.naturalWidth, img.naturalHeight, 44);
          tc.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 24 - sz/2, 28 - sz/2, sz, sz);
        }
      } else if (DRAW_FN[key]) {
        DRAW_FN[key](tc, 24, 28, 1);
      }
    }

    document.getElementById("libImageUpload").addEventListener("change", function() {
      if (!this.files || !this.files[0]) return;
      var fd = new FormData();
      fd.append("file", this.files[0]);
      fetch(API + "/furniture/" + CHANNEL + "/upload", { method: "POST", body: fd })
        .then(function(r) { return r.json(); })
        .then(function(r) {
          if (!r.ok) { toast("Upload failed: " + (r.error || "")); return; }
          libCurrentSpriteKey = r.sprite_key;
          document.getElementById("libSpriteKey").textContent = r.sprite_key;
          if (r.url) customImgCache[r.url] = null; // bust cache
          refreshLibPreview();
        });
    });

    function saveLibraryItem() {
      var isSeat = document.getElementById("libIsSeat").checked;
      var body = {
        name: document.getElementById("libName").value.trim(),
        sprite_key: libCurrentSpriteKey,
        is_seat: isSeat,
        radius: parseFloat(document.getElementById("libRadius").value),
        sit_direction: libSitDirection,
        default_scale: parseFloat(document.getElementById("libScale").value),
        seats_json: isSeat && libSeats.length > 0 ? JSON.stringify(libSeats) : null,
      };
      if (!body.name) { toast("Name is required"); return; }
      var req = libEditingId
        ? api("PUT", "/library/" + CHANNEL + "/" + libEditingId, body)
        : api("POST", "/library/" + CHANNEL, body);
      req.then(function(r) {
        if (!r.ok) { toast("Save failed"); return; }
        toast("Saved");
        closeLibraryEditor();
        loadLibrary();
      });
    }

    function resetLibraryItem() {
      if (!libEditingId) return;
      api("POST", "/library/" + CHANNEL + "/" + libEditingId + "/reset").then(function(r) {
        if (!r.ok) { toast("Reset failed"); return; }
        toast("Reset to default");
        closeLibraryEditor();
        loadLibrary();
      });
    }

    function deleteLibraryItem() {
      if (!libEditingId) return;
      if (!confirm("Delete this library item?")) return;
      api("DELETE", "/library/" + CHANNEL + "/" + libEditingId).then(function(r) {
        if (!r.ok) { toast(r.error || "Delete failed"); return; }
        closeLibraryEditor();
        loadLibrary();
      });
    }

    // --- Seat position editor ------------------------------------------

    function renderSeatEditor() {
      var cv = document.getElementById("seatEditorCanvas");
      if (!cv) return;
      var ctx = cv.getContext("2d");
      ctx.clearRect(0, 0, SEAT_PX, SEAT_PX);

      // Background
      ctx.fillStyle = "#0a0a14";
      ctx.fillRect(0, 0, SEAT_PX, SEAT_PX);

      // Center crosshair
      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(SEAT_PX / 2, 0); ctx.lineTo(SEAT_PX / 2, SEAT_PX); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, SEAT_PX / 2); ctx.lineTo(SEAT_PX, SEAT_PX / 2); ctx.stroke();

      // Draw furniture at canvas center, applying the library item's scale
      var key = libCurrentSpriteKey || "";
      if (key.startsWith("builtin:")) key = key.slice(8);
      var ds = SEAT_PX / (SEAT_WIN * EW);
      var libItemScale = parseFloat(document.getElementById("libScale").value) || 1;
      var ds_scaled = ds * libItemScale;
      if (key.startsWith("custom:")) {
        var fn = key.replace("custom:", "");
        var url = "/uploads/" + CHANNEL + "/" + fn;
        var img = customImgCache[url];
        if (img && img.complete && img.naturalWidth > 0) {
          var iw = img.naturalWidth * ds_scaled, ih = img.naturalHeight * ds_scaled;
          ctx.drawImage(img, SEAT_PX / 2 - iw / 2, SEAT_PX / 2 - ih / 2, iw, ih);
        }
      } else if (DRAW_FN[key]) {
        DRAW_FN[key](ctx, SEAT_PX / 2, SEAT_PX / 2, ds_scaled);
      }

      // Seat attraction radius ring
      var libRadiusEl = document.getElementById("libRadius");
      if (libRadiusEl) {
        var radPx = parseFloat(libRadiusEl.value || 0.05) * libItemScale * SEAT_PX / SEAT_WIN;
        ctx.strokeStyle = "rgba(124,92,191,0.2)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(SEAT_PX / 2, SEAT_PX / 2, radPx, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw each seat slot
      var ARROWS = ["\u2193", "\u2190", "\u2192", "\u2191"];
      for (var i = 0; i < libSeats.length; i++) {
        var seat = libSeats[i];
        var sx = sSeatToPx(seat.dx * libItemScale), sy = sSeatToPx(seat.dy * libItemScale);
        var isSel = i === libSelectedSeat;

        if (_refCharImg && _refCharImg.complete && _refCharImg.naturalWidth > 0) {
          // Draw down-facing idle frame (col 1, row 0 = src 48,0 48×48), scaled to match scene sprite_scale
          var cds = SEAT_PX / (SEAT_WIN * EW);
          var cSz = Math.round(48 * _seatCharScale * cds);
          ctx.drawImage(_refCharImg, 48, 0, 48, 48, sx - cSz / 2, sy - cSz / 2, cSz, cSz);
        } else {
          ctx.fillStyle = isSel ? "#9975d8" : "#5a3d8c";
          ctx.beginPath(); ctx.arc(sx, sy, 16, 0, Math.PI * 2); ctx.fill();
        }

        // Direction arrow
        if (seat.dir != null) {
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.font = "bold 14px system-ui"; ctx.textAlign = "center";
          ctx.fillText(ARROWS[seat.dir] || "", sx, sy + 5);
        }

        // Seat index - float above the character's head
        var _cSzHalf = Math.round(48 * _seatCharScale * (SEAT_PX / (SEAT_WIN * EW))) / 2;
        ctx.fillStyle = isSel ? "#c0aaff" : "rgba(255,255,255,0.4)";
        ctx.font = "12px system-ui"; ctx.textAlign = "center";
        ctx.fillText(i + 1, sx, sy - _cSzHalf - 4);

        // Selection ring
        if (isSel) {
          ctx.strokeStyle = "#7c5cbf"; ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.arc(sx, sy, _cSzHalf + 6, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    function renderSeatSlotList() {
      var el = document.getElementById("seatSlotList");
      if (!el) return;
      if (libSeats.length === 0) {
        el.innerHTML = '<span style="color:var(--muted);font-size:0.75rem;">No seats - click canvas to add</span>';
        return;
      }
      var DIRS = [
        { v: null, label: "\u00b7", title: "None" },
        { v: 0, label: "\u2193", title: "Down" },
        { v: 1, label: "\u2190", title: "Left" },
        { v: 2, label: "\u2192", title: "Right" },
        { v: 3, label: "\u2191", title: "Up" },
      ];
      var html = "";
      for (var i = 0; i < libSeats.length; i++) {
        var seat = libSeats[i];
        var dirBtns = DIRS.map(function(d, _i) {
          var si = i;
          var active = (d.v === null && seat.dir === null) || (d.v !== null && d.v === seat.dir) ? " active" : "";
          return '<button class="slot-dir-btn' + active + '" title="' + d.title + '" onclick="event.stopPropagation();setSeatDir(' + si + ',' + (d.v === null ? "null" : d.v) + ')">' + d.label + '</button>';
        }).join("");
        var selClass = i === libSelectedSeat ? " selected" : "";
        html += '<div class="seat-slot-row' + selClass + '" onclick="selectSeat(' + i + ')">'
          + '<span style="color:var(--muted);min-width:14px;font-size:0.7rem;">' + (i + 1) + '</span>'
          + dirBtns
          + '<span style="flex:1;font-size:0.6rem;color:var(--muted);padding:0 3px;white-space:nowrap;overflow:hidden;">'
          + seat.dx.toFixed(3) + ',' + seat.dy.toFixed(3)
          + '</span>'
          + '<button class="btn btn-danger btn-sm" style="padding:0 4px;font-size:0.65rem;line-height:1.3;" onclick="event.stopPropagation();removeSeat(' + i + ')">×</button>'
          + '</div>';
      }
      el.innerHTML = html;
    }

    function initSeatEditorCanvas() {
      var cv = document.getElementById("seatEditorCanvas");
      if (!cv || cv._seatInited) return;
      cv._seatInited = true;

      // Load reference character sprite once
      if (!_refCharImg) {
        api("GET", "/character/todi.wtf").then(function(data) {
          if (!data || !data.spriteUrl) return;
          var img = new Image();
          img.crossOrigin = "anonymous";
          img.src = data.spriteUrl;
          img.onload = function() { _refCharImg = img; renderSeatEditor(); };
        }).catch(function() {});
      }

      function getCvCoords(e) {
        var r = cv.getBoundingClientRect();
        return { x: (e.clientX - r.left) * SEAT_PX / r.width, y: (e.clientY - r.top) * SEAT_PX / r.height };
      }
      function nearestSeat(px, py) {
        var lscale = getLibItemScale();
        for (var i = 0; i < libSeats.length; i++) {
          var dx = px - sSeatToPx(libSeats[i].dx * lscale), dy = py - sSeatToPx(libSeats[i].dy * lscale);
          if (Math.sqrt(dx * dx + dy * dy) < 28) return i;
        }
        return -1;
      }

      cv.addEventListener("mousedown", function(e) {
        e.preventDefault();
        var p = getCvCoords(e);
        var hit = nearestSeat(p.x, p.y);
        if (hit >= 0) {
          _seatDragIdx = hit; libSelectedSeat = hit;
        } else {
          var lscale = getLibItemScale();
          var dx = Math.round(sPxToSeat(p.x) / lscale * 1000) / 1000;
          var dy = Math.round(sPxToSeat(p.y) / lscale * 1000) / 1000;
          libSeats.push({ dx: dx, dy: dy, dir: null });
          libSelectedSeat = libSeats.length - 1;
          _seatDragIdx = libSelectedSeat;
        }
        renderSeatEditor(); renderSeatSlotList();
      });
      cv.addEventListener("mousemove", function(e) {
        if (_seatDragIdx < 0) return;
        var p = getCvCoords(e);
        var lscale = getLibItemScale();
        libSeats[_seatDragIdx].dx = Math.round(sPxToSeat(p.x) / lscale * 1000) / 1000;
        libSeats[_seatDragIdx].dy = Math.round(sPxToSeat(p.y) / lscale * 1000) / 1000;
        renderSeatEditor(); renderSeatSlotList();
      });
      cv.addEventListener("mouseup", function() { _seatDragIdx = -1; });
      cv.addEventListener("mouseleave", function() { _seatDragIdx = -1; });
      cv.addEventListener("contextmenu", function(e) {
        e.preventDefault();
        var p = getCvCoords(e);
        var hit = nearestSeat(p.x, p.y);
        if (hit >= 0) removeSeat(hit);
      });
    }

    function seatCharScaleChanged() {
      var el = document.getElementById("seatCharScale");
      _seatCharScale = parseInt(el.value);
      document.getElementById("seatCharScaleVal").textContent = _seatCharScale + "×";
      renderSeatEditor();
    }
    function selectSeat(i) {
      libSelectedSeat = i;
      renderSeatEditor(); renderSeatSlotList();
    }
    function setSeatDir(i, dir) {
      if (i < 0 || i >= libSeats.length) return;
      libSeats[i].dir = dir;
      renderSeatEditor(); renderSeatSlotList();
    }
    function removeSeat(i) {
      if (i < 0 || i >= libSeats.length) return;
      libSeats.splice(i, 1);
      if (libSelectedSeat >= libSeats.length) libSelectedSeat = libSeats.length - 1;
      renderSeatEditor(); renderSeatSlotList();
    }
    function clearAllSeats() {
      libSeats = []; libSelectedSeat = -1;
      renderSeatEditor(); renderSeatSlotList();
    }

    // --- Layer management ----------------------------------------------
    var editorLayers = [];

    function loadLayers() {
      api("GET", "/layers/" + CHANNEL).then(function(layers) {
        editorLayers = layers;
        renderLayerList();
        updateLayerDropdown();
        renderEditor();
      });
    }

    function renderLayerList() {
      var el = document.getElementById("layerList");
      if (!editorLayers.length) { el.innerHTML = '<span style="color:var(--muted);">No layers</span>'; return; }
      var html = "";
      for (var i = 0; i < editorLayers.length; i++) {
        var layer = editorLayers[i];
        var isFirst = i === 0, isLast = i === editorLayers.length - 1;
        var upBtn = '<button class="layer-reorder-btn" onclick="moveLayerUp(' + layer.id + ')"' + (isFirst ? ' disabled' : '') + '>↑</button>';
        var downBtn = '<button class="layer-reorder-btn" onclick="moveLayerDown(' + layer.id + ')"' + (isLast ? ' disabled' : '') + '>↓</button>';
        var badge = layer.is_special ? '<span class="layer-special">(characters)</span>' : '';
        var delBtn = layer.is_special ? '' : '<button class="btn btn-danger btn-sm" onclick="removeEditorLayer(' + layer.id + ')" style="padding:1px 5px;font-size:0.75rem;">×</button>';
        html += '<div class="layer-row">' + upBtn + downBtn + '<span class="layer-name">' + escHtmlJs(layer.name) + badge + '</span>' + delBtn + '</div>';
      }
      el.innerHTML = html;
    }

    function updateLayerDropdown() {
      var sel = document.getElementById("propLayer");
      if (!sel) return;
      var nonSpecial = editorLayers.filter(function(l) { return !l.is_special; });
      sel.innerHTML = nonSpecial.map(function(l) {
        return '<option value="' + l.id + '">' + escHtmlJs(l.name) + '</option>';
      }).join("");
      // Restore selected item's layer if any
      if (selectedId) {
        var item = editorItems.find(function(i) { return i.id === selectedId; });
        if (item && item.layer_id != null) sel.value = item.layer_id;
      }
    }

    function _swapLayer(id, delta) {
      var idx = editorLayers.findIndex(function(l) { return l.id === id; });
      if (idx < 0 || (delta < 0 && idx <= 0) || (delta > 0 && idx >= editorLayers.length - 1)) return;
      var ids = editorLayers.map(function(l) { return l.id; });
      var tmp = ids[idx]; ids[idx] = ids[idx + delta]; ids[idx + delta] = tmp;
      api("POST", "/layers/" + CHANNEL + "/reorder", { ids: ids }).then(function(r) {
        if (r.ok) { editorLayers = r.layers; renderLayerList(); updateLayerDropdown(); renderEditor(); }
      });
    }

    function moveLayerUp(id) { _swapLayer(id, -1); }
    function moveLayerDown(id) { _swapLayer(id, 1); }

    function addEditorLayer() {
      var name = document.getElementById("newLayerName").value.trim();
      if (!name) return;
      api("POST", "/layers/" + CHANNEL, { name: name }).then(function(r) {
        if (r.ok) { document.getElementById("newLayerName").value = ""; loadLayers(); toast('Layer "' + name + '" added'); }
      });
    }

    function removeEditorLayer(id) {
      api("DELETE", "/layers/" + CHANNEL + "/" + id).then(function(r) {
        if (r.ok) { loadLayers(); loadEditorItems(); toast("Layer deleted"); }
        else toast("Cannot delete this layer");
      });
    }

    function updateFurnitureLayer() {
      if (!selectedId) return;
      var layerId = parseInt(document.getElementById("propLayer").value);
      if (!layerId) return;
      api("PUT", "/furniture/" + CHANNEL + "/" + selectedId, { layer_id: layerId }).then(function() { loadEditorItems(); });
    }

    function getLayerOrder(layerId) {
      if (layerId == null) return -1;
      var layer = editorLayers.find(function(l) { return l.id === layerId; });
      return layer ? layer.sort_order : 0;
    }

    function initEditor() {
      if (editorInited) { sizeEditor(); return; }
      editorInited = true;
      editorCanvas = document.getElementById("editorCanvas");
      editorCtx = editorCanvas.getContext("2d");

      editorCanvas.addEventListener("mousedown", function(e) {
        var p = canvasCoords(e);
        var hit = hitTest(p.x, p.y);
        if (hit) {
          dragItem = hit; dragOffX = p.x - hit.x; dragOffY = p.y - hit.y;
          selectItem(hit.id);
        } else {
          selectItem(null);
        }
      });
      editorCanvas.addEventListener("mousemove", function(e) {
        if (!dragItem) return;
        var p = canvasCoords(e);
        dragItem.x = Math.max(0.02, Math.min(0.98, p.x - dragOffX));
        dragItem.y = Math.max(0.02, Math.min(0.98, p.y - dragOffY));
        renderEditor();
      });
      editorCanvas.addEventListener("mouseup", function() {
        if (dragItem) {
          api("PUT", "/furniture/" + CHANNEL + "/" + dragItem.id, { x: dragItem.x, y: dragItem.y });
          dragItem = null;
        }
      });
      editorCanvas.addEventListener("mouseleave", function() {
        if (dragItem) {
          api("PUT", "/furniture/" + CHANNEL + "/" + dragItem.id, { x: dragItem.x, y: dragItem.y });
          dragItem = null;
        }
      });

      editorCanvas.addEventListener("keydown", function(e) {
        if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
          e.preventDefault();
          deleteSelected();
        }
      });

      loadLibrary();
      loadEditorItems();
      loadLayers();
      sizeEditor();
      window.addEventListener("resize", sizeEditor);
    }
  </script>
</body>
</html>`;
}
