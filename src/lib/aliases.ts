// 自定义 IP 名称：仅用于显示，最高优先级；绝不参与访问关系 / 策略匹配。
import { useSyncExternalStore } from "react";

export type IpAliases = Record<string, string>;
const KEY = "cfg.ipAliases";
const listeners = new Set<() => void>();
let cache: IpAliases | null = null;

const IPV4_RE = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

/** 归一化单个 IPv4（允许 /32），不合法返回 null。 */
export function normalizeIp(input: string): string | null {
  const v = input.trim().replace(/\/32$/, "");
  return IPV4_RE.test(v) ? v : null;
}

export function aliasFor(aliases: IpAliases, value: string | undefined): string | undefined {
  if (!value) return undefined;
  const ip = normalizeIp(value);
  return ip ? aliases[ip] : undefined;
}

/** 别名或 IP 是否命中搜索词（大小写不敏感）。 */
export function aliasMatches(aliases: IpAliases, ip: string, q: string): boolean {
  const a = aliasFor(aliases, ip);
  return !!a && a.toLowerCase().includes(q.trim().toLowerCase());
}

function read(): IpAliases {
  if (cache) return cache;
  if (typeof window === "undefined") return {};
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || "{}");
    cache = raw && typeof raw === "object" ? (raw as IpAliases) : {};
  } catch {
    cache = {};
  }
  return cache;
}

function write(next: IpAliases) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // ignore quota
  }
  listeners.forEach((l) => l());
}

export function setIpAlias(ip: string, name: string) {
  const n = normalizeIp(ip);
  if (!n) return false;
  const next = { ...read() };
  if (name.trim()) next[n] = name.trim();
  else delete next[n];
  write(next);
  return true;
}

export const removeIpAlias = (ip: string) => setIpAlias(ip, "");

const EMPTY: IpAliases = {};
function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useIpAliases(): IpAliases {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
