import { Hono } from "hono";
import { setCookie, deleteCookie } from "hono/cookie";
import { config } from "../config.js";
import { getDb } from "../db/index.js";
import {
  createAuthSession,
  getAuthSession,
  updateAuthSession,
  deleteAuthSession,
} from "./session.js";
import {
  createVerifiedLink,
  getVerifiedLinkByTwitchId,
  getVerifiedLinkByDid,
  deleteVerifiedLink,
} from "./verified-links.js";
import { getAtprotoOAuthClient } from "./atproto-client.js";
import { registerChannel } from "./channels.js";
import { joinBotChannel } from "../bot/chat.js";
import { startNpcTicker } from "../scene/npc.js";
import { AUTH_COOKIE_NAME, getSessionToken } from "./cookie.js";

export { getSessionToken } from "./cookie.js";

export const authRoutes = new Hono();

const COOKIE_OPTS = {
  httpOnly: true,
  secure: config.publicUrl.startsWith("https"),
  sameSite: "Lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 30, // 30 days
};

// --- Main auth page ---------------------------------------------------------

authRoutes.get("/", (c) => {
  const token = getSessionToken(c);
  const session = token ? getAuthSession(token) : null;

  const error = c.req.query("error");
  const success = c.req.query("success");
  const redirect = c.req.query("redirect");

  // If already authenticated and there's a redirect, go straight there
  if (redirect && session?.twitch_user_id) {
    return c.redirect(redirect);
  }

  // Determine page state
  let existingLink = null;
  if (session?.twitch_user_id) {
    existingLink = getVerifiedLinkByTwitchId(session.twitch_user_id);
  }

  const hasTwitch = !!session?.twitch_user_id;
  const isLinked = !!existingLink;

  // Check if the Bluesky OAuth session is still valid (may have been cleared for scope upgrade)
  let needsReauth = false;
  if (isLinked && existingLink) {
    const oauthRow = getDb()
      .query("SELECT 1 FROM atproto_oauth_sessions WHERE sub = ?")
      .get(existingLink.did);
    needsReauth = !oauthRow;
  }

  return c.html(renderAuthPage({ session, hasTwitch, isLinked, existingLink, error, success, redirect, needsReauth }));
});

// --- Twitch OAuth -----------------------------------------------------------

authRoutes.get("/twitch", (c) => {
  if (!config.twitch.clientId) {
    return c.redirect("/auth?error=Twitch+OAuth+not+configured");
  }

  const token = createAuthSession();
  const state = crypto.randomUUID();

  updateAuthSession(token, { oauth_state: state });

  setCookie(c, AUTH_COOKIE_NAME, token, COOKIE_OPTS);

  const params = new URLSearchParams({
    client_id: config.twitch.clientId,
    redirect_uri: `${config.publicUrl}/auth/callback`,
    response_type: "code",
    scope: "",
    state,
  });

  return c.redirect(`https://id.twitch.tv/oauth2/authorize?${params}`);
});

// Twitch OAuth callback (registered redirect URI)
authRoutes.get("/callback", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");
  const errorParam = c.req.query("error");

  if (errorParam) {
    return c.redirect(`/auth?error=Twitch+login+failed:+${encodeURIComponent(errorParam)}`);
  }

  if (!code || !state) {
    return c.redirect("/auth?error=Missing+authorization+code");
  }

  const token = getSessionToken(c);
  const session = token ? getAuthSession(token) : null;

  if (!session || session.oauth_state !== state) {
    return c.redirect("/auth?error=Invalid+session+state.+Please+try+again");
  }

  try {
    // Exchange code for access token
    const tokenRes = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.twitch.clientId,
        client_secret: config.twitch.clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: `${config.publicUrl}/auth/callback`,
      }),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.text();
      console.error("[auth] twitch token exchange failed:", err);
      return c.redirect("/auth?error=Twitch+token+exchange+failed");
    }

    const tokenData = (await tokenRes.json()) as { access_token: string };

    // Get user identity
    const userRes = await fetch("https://api.twitch.tv/helix/users", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        "Client-Id": config.twitch.clientId,
      },
    });

    if (!userRes.ok) {
      return c.redirect("/auth?error=Failed+to+get+Twitch+user+info");
    }

    const userData = (await userRes.json()) as {
      data: { id: string; login: string; display_name: string }[];
    };

    const user = userData.data[0];
    if (!user) {
      return c.redirect("/auth?error=No+Twitch+user+data+returned");
    }

    updateAuthSession(token!, {
      twitch_user_id: user.id,
      twitch_login: user.login,
      twitch_display: user.display_name,
      oauth_state: null, // consumed
    });

    // Register their channel and join the bot
    registerChannel(user.login, user.id);
    joinBotChannel(user.login);
    startNpcTicker(user.login);

    // Revoke the Twitch token - we only needed it for identity
    fetch("https://id.twitch.tv/oauth2/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.twitch.clientId,
        token: tokenData.access_token,
      }),
    }).catch((err) => console.warn("[auth] twitch token revoke failed (non-critical):", String(err)));

    return c.redirect("/auth");
  } catch (err: unknown) {
    console.error("[auth] twitch callback error:", err);
    return c.redirect("/auth?error=Twitch+authentication+failed");
  }
});

// --- AT Protocol OAuth ------------------------------------------------------

authRoutes.get("/atproto/client-metadata.json", async (c) => {
  const client = await getAtprotoOAuthClient();
  return c.json(client.clientMetadata);
});

authRoutes.post("/atproto/login", async (c) => {
  const token = getSessionToken(c);
  const session = token ? getAuthSession(token) : null;

  if (!session?.twitch_user_id) {
    return c.redirect("/auth?error=Please+login+with+Twitch+first");
  }

  try {
    const body = await c.req.parseBody();
    const handle = body.handle as string;

    if (!handle || !handle.includes(".")) {
      return c.redirect("/auth?error=Please+enter+a+valid+Bluesky+handle");
    }

    const client = await getAtprotoOAuthClient();
    const authUrl = await client.authorize(handle, { scope: "atproto repo:actor.rpg.stats" });

    return c.redirect(authUrl.toString());
  } catch (err: unknown) {
    console.error("[auth] atproto login error:", err);
    return c.redirect(
      `/auth?error=Failed+to+start+Bluesky+login.+Check+your+handle+and+try+again`
    );
  }
});

authRoutes.get("/atproto/callback", async (c) => {
  const token = getSessionToken(c);
  const session = token ? getAuthSession(token) : null;

  if (!session?.twitch_user_id) {
    return c.redirect("/auth?error=Session+expired.+Please+start+over");
  }

  try {
    const params = new URLSearchParams(c.req.url.split("?")[1] || "");
    const client = await getAtprotoOAuthClient();
    const { session: oauthSession } = await client.callback(params);

    const did = oauthSession.sub;

    // Resolve handle from DID
    let handle = did;
    try {
      const plcRes = await fetch(`https://plc.directory/${did}`);
      if (plcRes.ok) {
        const plcData = (await plcRes.json()) as any;
        const alsoKnownAs = plcData?.alsoKnownAs?.[0];
        if (alsoKnownAs?.startsWith("at://")) {
          handle = alsoKnownAs.replace("at://", "");
        }
      }
    } catch (err) {
      console.warn("[auth] handle resolution from plc.directory failed, using DID as handle:", String(err));
    }

    // Check if this DID is already linked to a different Twitch account
    const existingDidLink = getVerifiedLinkByDid(did);
    if (existingDidLink && existingDidLink.twitch_user_id !== session.twitch_user_id) {
      return c.redirect(
        `/auth?error=This+Bluesky+account+is+already+linked+to+Twitch+user+@${encodeURIComponent(existingDidLink.twitch_login)}.+Unlink+it+from+that+account+first`
      );
    }

    // Create the verified link
    createVerifiedLink(
      session.twitch_user_id,
      session.twitch_login!,
      session.twitch_display,
      did,
      handle
    );

    console.log(
      `[auth] linked twitch:${session.twitch_login} (${session.twitch_user_id}) <-> bsky:${handle} (${did})`
    );

    return c.redirect("/auth?success=1");
  } catch (err: unknown) {
    console.error("[auth] atproto callback error:", err);
    return c.redirect("/auth?error=Bluesky+authentication+failed.+Please+try+again");
  }
});

// --- Unlink & Logout --------------------------------------------------------

authRoutes.post("/unlink", (c) => {
  const token = getSessionToken(c);
  const session = token ? getAuthSession(token) : null;

  if (!session?.twitch_user_id) {
    return c.redirect("/auth?error=Not+logged+in");
  }

  deleteVerifiedLink(session.twitch_user_id);
  return c.redirect("/auth?success=unlinked");
});

// --- Character Reset (two-step) --------------------------------------------

authRoutes.get("/restart", async (c) => {
  const token = getSessionToken(c);
  const session = token ? getAuthSession(token) : null;
  if (!session?.twitch_user_id) return c.redirect("/auth");

  const link = getVerifiedLinkByTwitchId(session.twitch_user_id);
  if (!link) return c.redirect("/auth");

  const { getFullPlayer } = await import("../guildhall/player.js");
  const player = getFullPlayer(link.did);

  return c.html(renderRestartPage(link, player));
});

authRoutes.post("/restart/confirm", async (c) => {
  const token = getSessionToken(c);
  const session = token ? getAuthSession(token) : null;
  if (!session?.twitch_user_id) return c.redirect("/auth?error=Not+logged+in");

  const link = getVerifiedLinkByTwitchId(session.twitch_user_id);
  if (!link) return c.redirect("/auth?error=No+linked+account");

  const { resetPlayer } = await import("../guildhall/player.js");
  const player = resetPlayer(link.did);

  const { writeStatsToPds } = await import("../guildhall/pds-sync.js");
  writeStatsToPds(link.did, player).catch((err) =>
    console.error(`[pds-sync] restart sync failed for ${link.did}:`, (err as Error).message)
  );

  return c.redirect("/auth?success=restart");
});

authRoutes.get("/logout", (c) => {
  const token = getSessionToken(c);
  if (token) {
    deleteAuthSession(token);
  }
  deleteCookie(c, AUTH_COOKIE_NAME, { path: "/" });
  return c.redirect("/auth");
});

// --- HTML Renderer ----------------------------------------------------------

function renderAuthPage(opts: {
  session: any;
  hasTwitch: boolean;
  isLinked: boolean;
  existingLink: any;
  error: string | undefined;
  success: string | undefined;
  redirect?: string;
  needsReauth?: boolean;
}): string {
  const { session, hasTwitch, isLinked, existingLink, error, success, needsReauth } = opts;

  let statusHtml = "";

  if (error) {
    statusHtml = `<div class="alert alert-error">${escHtml(decodeURIComponent(error))}</div>`;
  }

  if (success === "1") {
    statusHtml = `<div class="alert alert-success">Accounts linked successfully! You can now type <strong>!join</strong> in any Twitch chat where the bot is active.</div>`;
  } else if (success === "unlinked") {
    statusHtml = `<div class="alert alert-success">Accounts unlinked. You can link a new Bluesky account below.</div>`;
  } else if (success === "restart") {
    statusHtml = `<div class="alert alert-success">Character reset to Lv.1 G-Tier. A fresh start! Type <strong>!join</strong> to begin again.</div>`;
  }

  let bodyHtml: string;

  if (isLinked && hasTwitch) {
    // Fully linked
    bodyHtml = `
      <div class="card">
        <div class="card-icon">&#10003;</div>
        <h2>Accounts Linked</h2>
        <div class="link-info">
          <div class="identity">
            <span class="label">Twitch</span>
            <span class="value">@${escHtml(existingLink.twitch_login)}</span>
          </div>
          <div class="arrow">&#8596;</div>
          <div class="identity">
            <span class="label">Bluesky</span>
            <span class="value">@${escHtml(existingLink.handle)}</span>
          </div>
        </div>
        ${needsReauth ? `
        <div class="alert alert-reauth">
          <strong>Re-authorization needed.</strong> The guildhall added new features that require updated permissions.
          <form method="POST" action="/auth/atproto/login" style="margin-top:0.6rem">
            <input type="hidden" name="handle" value="${escHtml(existingLink.handle)}">
            <button type="submit" class="btn btn-bluesky" style="width:auto">Re-authorize Bluesky</button>
          </form>
        </div>
        ` : `<p class="hint">Type <strong>!join</strong> in any channel where the guildhall bot is active.</p>`}
        <div class="channel-links">
          <a href="/scene/${escHtml(existingLink.twitch_login)}" class="channel-link">Scene: <code>/scene/${escHtml(existingLink.twitch_login)}</code></a>
          <a href="/admin/${escHtml(existingLink.twitch_login)}" class="channel-link">Admin: <code>/admin/${escHtml(existingLink.twitch_login)}</code></a>
        </div>
        <div class="actions">
          <a href="/auth/restart" class="btn btn-muted">Reset Character</a>
          <form method="POST" action="/auth/unlink" onsubmit="return confirm('Unlink your accounts?')">
            <button type="submit" class="btn btn-danger">Unlink</button>
          </form>
          <a href="/auth/logout" class="btn btn-muted">Logout</a>
        </div>
      </div>`;
  } else if (hasTwitch) {
    // Twitch done, need Bluesky
    bodyHtml = `
      <div class="card">
        <div class="step-badge">Step 2 of 2</div>
        <h2>Link your Bluesky Account</h2>
        <p class="subtitle">Logged in as <strong>@${escHtml(session.twitch_login)}</strong> on Twitch</p>
        <form method="POST" action="/auth/atproto/login" class="form">
          <label for="handle">Bluesky Handle</label>
          <input type="text" id="handle" name="handle" placeholder="yourname.bsky.social" required autofocus>
          <button type="submit" class="btn btn-bluesky">Link Bluesky Account</button>
        </form>
        <a href="/auth/logout" class="btn-link">Start over</a>
      </div>`;
  } else {
    // Not logged in
    bodyHtml = `
      <div class="card">
        <div class="step-badge">Step 1 of 2</div>
        <h2>Link your Accounts</h2>
        <p class="subtitle">Verify you own both your Twitch and Bluesky accounts to join the guildhall.</p>
        <a href="/auth/twitch" class="btn btn-twitch">Login with Twitch</a>
      </div>`;
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Guildhall - Link Accounts</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --bg: #0f0f1a; --surface: #1a1a2e; --border: #333355;
      --text: #e0e0f0; --muted: #8888aa; --accent: #7c5cbf;
      --twitch: #9146ff; --bluesky: #0085ff;
      --danger: #e74c3c; --success: #2ecc71;
    }
    body {
      font-family: system-ui, sans-serif; background: var(--bg); color: var(--text);
      min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 1rem;
    }
    .container { width: 100%; max-width: 440px; }
    .header { text-align: center; margin-bottom: 1.5rem; }
    .header h1 { font-size: 1.5rem; color: var(--accent); margin-bottom: 0.3rem; }
    .header p { color: var(--muted); font-size: 0.9rem; }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
      padding: 2rem; text-align: center;
    }
    .card h2 { font-size: 1.2rem; margin-bottom: 0.5rem; }
    .card .subtitle { color: var(--muted); font-size: 0.9rem; margin-bottom: 1.5rem; }
    .step-badge {
      display: inline-block; font-size: 0.75rem; color: var(--accent);
      border: 1px solid var(--accent); border-radius: 20px;
      padding: 0.15rem 0.7rem; margin-bottom: 1rem; text-transform: uppercase; letter-spacing: 0.05em;
    }
    .card-icon {
      font-size: 2.5rem; color: var(--success); margin-bottom: 0.5rem;
    }
    .btn {
      display: inline-block; padding: 0.65rem 1.5rem; border: none; border-radius: 8px;
      font-size: 0.95rem; cursor: pointer; color: #fff; text-decoration: none;
      transition: opacity 0.15s; font-weight: 500;
    }
    .btn:hover { opacity: 0.85; }
    .btn-twitch { background: var(--twitch); }
    .btn-bluesky { background: var(--bluesky); width: 100%; }
    .btn-danger { background: var(--danger); }
    .btn-muted { background: #444466; }
    .btn-link { color: var(--muted); font-size: 0.85rem; display: inline-block; margin-top: 1rem; text-decoration: underline; }
    .form { text-align: left; }
    .form label { display: block; font-size: 0.85rem; color: var(--muted); margin-bottom: 0.3rem; }
    .form input {
      width: 100%; background: var(--bg); border: 1px solid var(--border); color: var(--text);
      padding: 0.55rem 0.8rem; border-radius: 8px; font-size: 0.95rem; margin-bottom: 1rem;
    }
    .form input:focus { outline: none; border-color: var(--bluesky); }
    .link-info { display: flex; align-items: center; justify-content: center; gap: 1rem; margin: 1.5rem 0; }
    .identity { display: flex; flex-direction: column; align-items: center; gap: 0.2rem; }
    .identity .label { font-size: 0.75rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
    .identity .value { font-size: 1rem; font-weight: 500; }
    .arrow { font-size: 1.5rem; color: var(--accent); }
    .hint { color: var(--muted); font-size: 0.85rem; margin-bottom: 1rem; }
    .channel-links { display: flex; flex-direction: column; gap: 0.4rem; margin-bottom: 1.5rem; }
    .channel-link {
      display: block; background: var(--bg); border: 1px solid var(--border); border-radius: 8px;
      padding: 0.5rem 0.8rem; font-size: 0.85rem; color: var(--muted); text-decoration: none;
      transition: border-color 0.15s;
    }
    .channel-link:hover { border-color: var(--accent); }
    .channel-link code { color: var(--text); }
    .actions { display: flex; gap: 0.5rem; justify-content: center; align-items: center; }
    .actions form { margin: 0; }
    .actions .btn { display: inline-flex; align-items: center; line-height: 1; }
    .alert { padding: 0.7rem 1rem; border-radius: 8px; font-size: 0.9rem; margin-bottom: 1rem; }
    .alert-error { background: rgba(231,76,60,0.15); border: 1px solid var(--danger); color: #ff7b7b; }
    .alert-success { background: rgba(46,204,113,0.15); border: 1px solid var(--success); color: #7bffb3; }
    .alert-reauth { background: rgba(0,133,255,0.12); border: 1px solid var(--bluesky); color: #88ccff; padding: 0.9rem 1rem; border-radius: 8px; font-size: 0.9rem; margin-bottom: 1rem; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Guildhall</h1>
      <p>Link your Twitch and Bluesky accounts</p>
    </div>
    ${statusHtml}
    ${bodyHtml}
  </div>
</body>
</html>`;
}

function renderRestartPage(link: any, player: any): string {
  const hasStats = !!player;
  const statsHtml = hasStats
    ? `<div class="stats-grid">
        <div class="stat"><span class="stat-label">Level</span><span class="stat-value">${player.level}</span></div>
        <div class="stat"><span class="stat-label">EXP</span><span class="stat-value">${player.exp}</span></div>
        <div class="stat"><span class="stat-label">Gold</span><span class="stat-value">${player.gold}</span></div>
        <div class="stat"><span class="stat-label">Guild Tier</span><span class="stat-value">${player.guildTier}-Tier</span></div>
        <div class="stat"><span class="stat-label">Guild EXP</span><span class="stat-value">${player.guildExp}</span></div>
       </div>`
    : `<p class="hint">No guildhall stats found yet.</p>`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Guildhall - Reset Character</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --bg: #0f0f1a; --surface: #1a1a2e; --border: #333355;
      --text: #e0e0f0; --muted: #8888aa; --accent: #7c5cbf;
      --danger: #e74c3c; --success: #2ecc71;
    }
    body {
      font-family: system-ui, sans-serif; background: var(--bg); color: var(--text);
      min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 1rem;
    }
    .container { width: 100%; max-width: 440px; }
    .header { text-align: center; margin-bottom: 1.5rem; }
    .header h1 { font-size: 1.5rem; color: var(--danger); margin-bottom: 0.3rem; }
    .header p { color: var(--muted); font-size: 0.9rem; }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
      padding: 2rem; text-align: center;
    }
    .card h2 { font-size: 1.2rem; margin-bottom: 0.5rem; }
    .warning { color: #ff7b7b; font-size: 0.9rem; margin: 1rem 0; line-height: 1.5; }
    .stats-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; margin: 1rem 0;
      text-align: left;
    }
    .stat {
      background: var(--bg); border: 1px solid var(--border); border-radius: 8px;
      padding: 0.5rem 0.7rem; display: flex; justify-content: space-between;
    }
    .stat-label { color: var(--muted); font-size: 0.8rem; }
    .stat-value { font-weight: 600; font-size: 0.9rem; }
    .hint { color: var(--muted); font-size: 0.85rem; margin: 1rem 0; }
    .btn {
      display: inline-block; padding: 0.65rem 1.5rem; border: none; border-radius: 8px;
      font-size: 0.95rem; cursor: pointer; color: #fff; text-decoration: none;
      transition: opacity 0.15s; font-weight: 500;
    }
    .btn:hover { opacity: 0.85; }
    .btn-danger { background: var(--danger); }
    .btn-muted { background: #444466; }
    .actions { display: flex; gap: 0.5rem; justify-content: center; margin-top: 1.5rem; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Reset Character</h1>
      <p>@${escHtml(link.handle)}</p>
    </div>
    <div class="card">
      <h2>Current Stats</h2>
      ${statsHtml}
      <p class="warning">This will permanently reset your guildhall character to Level 1, G-Tier with 0 EXP and 0 Gold. This cannot be undone.</p>
      <div class="actions">
        <a href="/auth" class="btn btn-muted">Cancel</a>
        <form method="POST" action="/auth/restart/confirm">
          <button type="submit" class="btn btn-danger">Reset Character</button>
        </form>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
