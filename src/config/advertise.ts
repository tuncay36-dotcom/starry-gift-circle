/**
 * Advertise & USDT payment configuration.
 * Update ADVERTISE_USDT_WALLET to change the receiving USDT (TRC20 Only) address across the app.
 */
export const ADVERTISE_USDT_WALLET = "TNLJc1jdcfEZiuH9zDAbeiftEY4mQHmnNp";
export const ADVERTISE_USDT_NETWORK = "TRC20 Only";

export type AdPlatform = "telegram" | "youtube" | "instagram" | "tiktok";

export const ADVERTISE_PLATFORMS: readonly {
  id: AdPlatform;
  label: string;
  placeholder: string;
  hosts: readonly string[];
}[] = [
  {
    id: "telegram",
    label: "Telegram",
    placeholder: "https://t.me/yourchannel",
    hosts: ["t.me", "telegram.me", "telegram.dog"],
  },
  {
    id: "youtube",
    label: "YouTube",
    placeholder: "https://youtube.com/@yourchannel",
    hosts: ["youtube.com", "youtu.be"],
  },
  {
    id: "instagram",
    label: "Instagram",
    placeholder: "https://instagram.com/yourhandle",
    hosts: ["instagram.com"],
  },
  {
    id: "tiktok",
    label: "TikTok",
    placeholder: "https://tiktok.com/@yourhandle",
    hosts: ["tiktok.com"],
  },
] as const;

export const ADVERTISE_PACKAGES = [
  { clicks: 100, usdt: 2, label: "100 Clicks" },
  { clicks: 500, usdt: 8, label: "500 Clicks" },
  { clicks: 1000, usdt: 15, label: "1,000 Clicks" },
] as const;

export type AdPackageClicks = (typeof ADVERTISE_PACKAGES)[number]["clicks"];

export const SPONSORED_TASK_REWARD_STARS = 0.25;
export const SPONSORED_TASK_WAIT_SECONDS = 5;

export function getAdvertisePackage(clicks: number) {
  return ADVERTISE_PACKAGES.find((pkg) => pkg.clicks === clicks);
}

export function isValidPlatformUrl(platform: AdPlatform, rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    const spec = ADVERTISE_PLATFORMS.find((p) => p.id === platform);
    if (!spec) return false;
    return spec.hosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}
