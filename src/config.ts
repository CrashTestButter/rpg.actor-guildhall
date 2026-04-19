export const config = {
  publicUrl: process.env.PUBLIC_URL || "http://localhost:3100",
  port: parseInt(process.env.PORT || "3100", 10),
  databasePath: process.env.DATABASE_PATH || "./data/guildhall.db",
  twitch: {
    botUsername: process.env.TWITCH_BOT_USERNAME || "",
    botToken: process.env.TWITCH_BOT_TOKEN || "",
    channels: (process.env.TWITCH_CHANNELS || "")
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean),
    clientId: process.env.TWITCH_CLIENT_ID || "",
    clientSecret: process.env.TWITCH_CLIENT_SECRET || "",
  },
  atproto: {
    oauthPrivateKeyJwk: process.env.OAUTH_PRIVATE_KEY_JWK || "",
  },
} as const;
