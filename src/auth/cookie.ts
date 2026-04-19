import { getCookie } from "hono/cookie";

export const AUTH_COOKIE_NAME = "guildhall_auth";

export function getSessionToken(c: any): string | undefined {
  return getCookie(c, AUTH_COOKIE_NAME);
}
