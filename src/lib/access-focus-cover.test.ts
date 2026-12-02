import test from "node:test";
import assert from "node:assert/strict";
import { filterLinesByFocus, getFocusLines } from "./access";
import { parseConfig } from "./parser/index";

const CFG = [
  "address 财富大厦统一出口",
  " host-address 10.1.1.1",
  "address 防火墙IP",
  " host-address 192.0.2.1",
  "service web-27443",
  " tcp dest 27443",
  "ip nat destination ge0/0 any 防火墙IP web-27443 192.0.2.40 service 443 146",
  "ip nat 146 unit-id 1",
].join("\n");

test("focusing a specific source also lists any-source paths that apply to it", () => {
  const cfg = parseConfig(CFG);
  const lines = getFocusLines(cfg);
  const out = filterLinesByFocus(lines, "src", "财富大厦统一出口", cfg);
  assert.ok(out.some((l) => l.src === "any" && l.nat.length > 0));
});

test("any-source rows keep only policies that apply to the focused source", () => {
  const cfg = parseConfig(
    [
      CFG,
      "address 其他来源",
      " host-address 10.9.9.9",
      "policy 1",
      " src-addr 其他来源",
      " dst-addr 192.0.2.40",
      " service any",
      " action permit",
      " enable",
      "exit",
    ].join("\n"),
  );
  const out = filterLinesByFocus(getFocusLines(cfg), "src", "财富大厦统一出口", cfg);
  assert.ok(out.length > 0);
  for (const l of out) assert.equal(l.policies.length, 0);
});
