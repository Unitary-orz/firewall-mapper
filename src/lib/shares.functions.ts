import { createServerFn } from "@tanstack/react-start";
import { isShareActive, isShareDuration, computeExpiry, MAX_SHARE_BYTES } from "./shareExpiry";

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(pw: string, saltHex: string): Promise<string> {
  const salt = new Uint8Array(saltHex.match(/../g)!.map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

const MAX_ATTEMPTS = 10;

function randomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function checkOwnerKey(v: unknown): string {
  if (typeof v !== "string" || v.length < 32 || v.length > 128) throw new Error("无效的分享者标识");
  return v;
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function purgeExpired() {
  const db = await admin();
  await db.from("config_shares").delete().lt("expires_at", new Date().toISOString());
}

export const createShare = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = d as Record<string, unknown>;
    if (!o || typeof o["content"] !== "string" || !o["content"]) throw new Error("没有可分享的配置");
    if (o["content"].length > MAX_SHARE_BYTES) throw new Error("配置过大，无法分享");
    if (!isShareDuration(o["duration"])) throw new Error("无效的有效期");
    const fileName = typeof o["fileName"] === "string" ? o["fileName"].slice(0, 255) : null;
    const configUpdatedAt = typeof o["configUpdatedAt"] === "string" ? o["configUpdatedAt"] : null;
    const pw = o["password"];
    if (typeof pw !== "string" || pw.length < 4 || pw.length > 64) throw new Error("访问密码需 4–64 位");
    return {
      password: pw,
      content: o["content"],
      duration: o["duration"],
      fileName,
      configUpdatedAt,
      ownerKey: checkOwnerKey(o["ownerKey"]),
    };
  })
  .handler(async ({ data }) => {
    await purgeExpired();
    const db = await admin();
    const token = randomToken();
    const expiresAt = computeExpiry(data.duration).toISOString();
    const salt = randomToken().slice(0, 32);
    const passwordHash = await hashPassword(data.password, salt);
    const { error } = await db.from("config_shares").insert({
      token,
      owner_hash: await sha256(data.ownerKey),
      file_name: data.fileName,
      content: data.content,
      config_updated_at: data.configUpdatedAt,
      expires_at: expiresAt,
      password_hash: passwordHash,
      password_salt: salt,
    });
    if (error) {
      console.error("createShare", error);
      throw new Error("生成分享链接失败");
    }
    return { token, expiresAt };
  });

export const getShare = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = d as Record<string, unknown>;
    const t = o?.["token"];
    const pw = typeof o?.["password"] === "string" ? (o["password"] as string).slice(0, 64) : "";
    if (typeof t !== "string" || !/^[0-9a-f]{48}$/.test(t)) return { token: "", password: pw };
    return { token: t, password: pw };
  })
  .handler(async ({ data }) => {
    if (!data.token) return { ok: false as const, reason: "invalid" as const };
    const db = await admin();
    const { data: row } = await db
      .from("config_shares")
      .select("id, file_name, content, config_updated_at, expires_at, revoked, password_hash, password_salt, failed_attempts")
      .eq("token", data.token)
      .maybeSingle();
    if (!row || !isShareActive({ expiresAt: row.expires_at, revoked: row.revoked })) {
      return { ok: false as const, reason: "invalid" as const };
    }
    if (row.password_hash && row.password_salt) {
      if (row.failed_attempts >= MAX_ATTEMPTS) return { ok: false as const, reason: "locked" as const };
      if (!data.password) return { ok: false as const, reason: "password" as const };
      const h = await hashPassword(data.password, row.password_salt);
      if (h !== row.password_hash) {
        await db.from("config_shares").update({ failed_attempts: row.failed_attempts + 1 }).eq("id", row.id);
        return { ok: false as const, reason: "wrong" as const };
      }
    }
    return {
      ok: true as const,
      fileName: row.file_name,
      content: row.content,
      configUpdatedAt: row.config_updated_at,
      expiresAt: row.expires_at,
    };
  });

export const listMyShares = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ ownerKey: checkOwnerKey((d as Record<string, unknown>)?.["ownerKey"]) }))
  .handler(async ({ data }) => {
    await purgeExpired();
    const db = await admin();
    const { data: rows } = await db
      .from("config_shares")
      .select("token, file_name, expires_at, created_at, revoked")
      .eq("owner_hash", await sha256(data.ownerKey))
      .eq("revoked", false)
      .order("created_at", { ascending: false })
      .limit(50);
    return (rows ?? []).map((r) => ({
      token: r.token,
      fileName: r.file_name,
      expiresAt: r.expires_at,
      createdAt: r.created_at,
    }));
  });

export const revokeShare = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = d as Record<string, unknown>;
    if (typeof o?.["token"] !== "string") throw new Error("无效链接");
    return { token: o["token"], ownerKey: checkOwnerKey(o["ownerKey"]) };
  })
  .handler(async ({ data }) => {
    const db = await admin();
    const { error } = await db
      .from("config_shares")
      .delete()
      .eq("token", data.token)
      .eq("owner_hash", await sha256(data.ownerKey));
    if (error) throw new Error("撤销失败");
    return { ok: true };
  });
