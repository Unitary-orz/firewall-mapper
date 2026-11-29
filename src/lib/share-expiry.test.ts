import test from "node:test";
import assert from "node:assert/strict";
import { computeExpiry, isShareActive, isShareDuration } from "./shareExpiry";

const now = new Date("2026-11-29T00:00:00Z");

test("有效期 1 小时 / 1 天 / 1 周", () => {
  assert.equal(computeExpiry("1h", now).toISOString(), "2026-11-29T01:00:00.000Z");
  assert.equal(computeExpiry("1d", now).toISOString(), "2026-11-30T00:00:00.000Z");
  assert.equal(computeExpiry("7d", now).toISOString(), "2026-12-06T00:00:00.000Z");
});
test("只接受 1h/1d/7d", () => {
  assert.equal(isShareDuration("30d"), false);
  assert.equal(isShareDuration("1h"), true);
});
test("过期或撤销后不可读取", () => {
  assert.equal(isShareActive({ expiresAt: "2026-11-28T23:59:59Z", revoked: false }, now), false);
  assert.equal(isShareActive({ expiresAt: "2026-11-29T00:00:01Z", revoked: false }, now), true);
  assert.equal(isShareActive({ expiresAt: "2026-12-29T00:00:00Z", revoked: true }, now), false);
});
