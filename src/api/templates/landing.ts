export function landingTemplate(): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Guildhall - rpg.actor on Twitch</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --bg: #0f0f1a; --surface: #1a1a2e; --border: #333355;
      --text: #e0e0f0; --muted: #8888aa; --accent: #7c5cbf;
      --twitch: #9146ff; --bluesky: #0085ff;
    }
    body {
      font-family: system-ui, sans-serif; background: var(--bg); color: var(--text);
      min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 2rem;
    }
    .container { max-width: 600px; width: 100%; }
    h1 { font-size: 2rem; color: var(--accent); margin-bottom: 0.3rem; }
    .tagline { color: var(--muted); font-size: 1.1rem; margin-bottom: 2rem; }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
      padding: 1.5rem; margin-bottom: 1rem;
    }
    .card h2 { font-size: 1rem; color: var(--accent); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 0.05em; }
    .card p { color: var(--muted); font-size: 0.9rem; line-height: 1.5; }
    .card code { background: var(--bg); padding: 0.15rem 0.4rem; border-radius: 4px; font-size: 0.85rem; color: var(--text); }
    .steps { list-style: none; counter-reset: step; }
    .steps li { counter-increment: step; padding: 0.4rem 0; font-size: 0.9rem; color: var(--muted); line-height: 1.5; }
    .steps li::before {
      content: counter(step); display: inline-flex; align-items: center; justify-content: center;
      width: 1.4rem; height: 1.4rem; border-radius: 50%; background: var(--accent); color: #fff;
      font-size: 0.75rem; font-weight: 600; margin-right: 0.6rem; vertical-align: middle;
    }
    .links { display: flex; gap: 0.5rem; margin-top: 1.5rem; flex-wrap: wrap; }
    .btn {
      display: inline-block; padding: 0.6rem 1.2rem; border-radius: 8px;
      font-size: 0.9rem; color: #fff; text-decoration: none; font-weight: 500;
      transition: opacity 0.15s;
    }
    .btn:hover { opacity: 0.85; }
    .btn-accent { background: var(--accent); }
    .btn-twitch { background: var(--twitch); }
    .btn-muted { background: #444466; }
    .powered { margin-top: 2rem; text-align: center; font-size: 0.8rem; color: var(--muted); }
    .powered a { color: var(--accent); text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Guildhall</h1>
    <p class="tagline">Your rpg.actor characters, live on Twitch.</p>

    <div class="card">
      <h2>What is this?</h2>
      <p>Guildhall is a Twitch stream overlay where your <a href="https://rpg.actor" style="color:var(--accent)">rpg.actor</a> characters gather, idle, and battle - right on stream. Characters are loaded from the AT Protocol (Bluesky), so your stats and sprites travel with you.</p>
    </div>

    <div class="card">
      <h2>For Streamers</h2>
      <ol class="steps">
        <li>Log in with Twitch at <a href="/auth" style="color:var(--accent)">/auth</a> to claim your channel</li>
        <li>Add <code>/scene/yourchannel</code> as an OBS browser source (1920x1080, transparent)</li>
        <li>Manage your scene at <code>/admin/yourchannel</code></li>
      </ol>
    </div>

    <div class="card">
      <h2>For Viewers</h2>
      <ol class="steps">
        <li>Create a character at <a href="https://rpg.actor" style="color:var(--accent)">rpg.actor</a> with a sprite</li>
        <li>Link your Twitch and Bluesky accounts at <a href="/auth" style="color:var(--accent)">/auth</a></li>
        <li>Type <code>!join</code> in any guildhall-enabled Twitch chat</li>
      </ol>
    </div>

    <div class="card">
      <h2>Try the Demo</h2>
      <p>No login needed - see how it looks and play with the admin panel.</p>
    </div>

    <div class="links">
      <a href="/auth" class="btn btn-twitch">Login / Link Accounts</a>
      <a href="/admin/demo" class="btn btn-accent">Demo Admin</a>
      <a href="/scene/demo" class="btn btn-muted">Demo Scene</a>
    </div>

    <div class="powered">
      Powered by <a href="https://rpg.actor">rpg.actor</a> &middot; Characters live on the <a href="https://atproto.com">AT Protocol</a>
    </div>
  </div>
</body>
</html>`;
}
