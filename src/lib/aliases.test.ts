import test from "node:test";
import assert from "node:assert/strict";
import { aliasFor, normalizeIp } from "./aliases";

test("only accepts a single IPv4", () => {
  assert.equal(normalizeIp("172.23.51.138"), "172.23.51.138");
  assert.equal(normalizeIp("172.23.51.138/32"), "172.23.51.138");
  assert.equal(normalizeIp("172.23.51.0/24"), null);
  assert.equal(normalizeIp("10.0.0.1-10.0.0.9"), null);
  assert.equal(normalizeIp("300.1.1.1"), null);
});

test("matches the exact IP only", () => {
  const a = { "172.23.51.138": "防火墙内网IP" };
  assert.equal(aliasFor(a, "172.23.51.138"), "防火墙内网IP");
  assert.equal(aliasFor(a, "172.23.51.138/32"), "防火墙内网IP");
  assert.equal(aliasFor(a, "172.23.51.13"), undefined);
});
