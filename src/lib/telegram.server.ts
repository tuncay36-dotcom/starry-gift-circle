import { createHmac, createHash, timingSafeEqual } from "crypto";

export function botToken(): string {
  const t = process.env["TELEGRAM_BOT_TOKEN"];
  if (!t) throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  return t;
}

export function webhookSecret(): string {
  return createHash("sha256").update(`gamelevel-webhook:${botToken()}`).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const l = Buffer.from(a);
  const r = Buffer.from(b);
  return l.length === r.length && timingSafeEqual(l, r);
}

export type TgUser = { id: number; first_name: string; username?: string };

/** Verifies Telegram WebApp initData and returns the user. Throws when invalid. */
export function verifyInitData(initData: string): TgUser {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) throw new Error("Unauthorized");
  params.delete("hash");
  const check = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken()).digest();
  const calc = createHmac("sha256", secret).update(check).digest("hex");
  if (!safeEqual(calc, hash)) throw new Error("Unauthorized");
  const authDate = Number(params.get("auth_date") ?? 0);
  if (Date.now() / 1000 - authDate > 86400) throw new Error("Session expired");
  const user = JSON.parse(params.get("user") ?? "null") as TgUser | null;
  if (!user?.id) throw new Error("Unauthorized");
  return user;
}

export async function tg<T = unknown>(method: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`https://api.telegram.org/bot${botToken()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
  if (!json.ok) {
    console.error(`Telegram ${method} failed [${res.status}]: ${json.description}`);
    throw new Error(`Telegram ${method} failed`);
  }
  return json.result as T;
}
