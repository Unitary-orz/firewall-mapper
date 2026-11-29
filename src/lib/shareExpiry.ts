export const SHARE_DURATIONS = {
  "1h": { label: "1 小时", ms: 60 * 60 * 1000 },
  "1d": { label: "1 天", ms: 24 * 60 * 60 * 1000 },
  "7d": { label: "1 周", ms: 7 * 24 * 60 * 60 * 1000 },
} as const;

export type ShareDuration = keyof typeof SHARE_DURATIONS;

export function isShareDuration(v: unknown): v is ShareDuration {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(SHARE_DURATIONS, v);
}

export function computeExpiry(duration: ShareDuration, now: Date = new Date()): Date {
  return new Date(now.getTime() + SHARE_DURATIONS[duration].ms);
}

export function isShareActive(
  share: { expiresAt: string | Date; revoked: boolean },
  now: Date = new Date(),
): boolean {
  return !share.revoked && new Date(share.expiresAt).getTime() > now.getTime();
}

export function formatRemaining(expiresAt: string | Date, now: Date = new Date()): string {
  const ms = new Date(expiresAt).getTime() - now.getTime();
  if (ms <= 0) return "已过期";
  const min = Math.ceil(ms / 60000);
  if (min < 60) return `${min} 分钟`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} 小时${min % 60 ? ` ${min % 60} 分钟` : ""}`;
  const d = Math.floor(h / 24);
  return `${d} 天${h % 24 ? ` ${h % 24} 小时` : ""}`;
}

export const MAX_SHARE_BYTES = 10 * 1024 * 1024;
