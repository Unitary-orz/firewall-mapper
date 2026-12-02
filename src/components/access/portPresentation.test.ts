import test from "node:test";
import assert from "node:assert/strict";
import { countPolicyActions, lineVerdict, summarizeChain } from "./portPresentation";

const port = (id: number, ids: string[], action = ids.length ? "associated" : "unassociated") => ({
  id,
  action,
  policies: ids.map((pid) => ({ id: pid, action: "permit" })),
});

test("同一链路多个端口合成一行，已关联端口排在前面", () => {
  const r = summarizeChain([port(8080, []), port(443, ["34"]), port(80, ["34", "52"])]);
  assert.deepEqual(r.ports.map((p) => p.id), [443, 80, 8080]);
  assert.equal(r.action, "associated");
});
test("策略按编号去重计数", () => {
  const r = summarizeChain([port(443, ["34"]), port(80, ["34", "52"])]);
  assert.equal(r.policies.length, 2);
});
test("全部未关联时整行为未关联", () => {
  const r = summarizeChain([port(80, []), port(8080, [])]);
  assert.equal(r.action, "unassociated");
  assert.equal(r.policies.length, 0);
});
test("任一端口为 deny 时整行为 deny", () => {
  const r = summarizeChain([port(443, ["34"]), port(22, [], "deny")]);
  assert.equal(r.action, "deny");
});
test("单端口保留原状态", () => {
  const r = summarizeChain([port(80, [])]);
  assert.equal(r.ports.length, 1);
  assert.equal(r.action, "unassociated");
});

const line = (action: string, policies: { id: string; action: string }[]) => ({ action, policies });

test("命中策略全为 deny 的行判定为 deny，即使行本身只标了已关联", () => {
  assert.equal(lineVerdict(line("associated", [{ id: "88", action: "deny" }])), "deny");
  assert.equal(lineVerdict(line("associated", [])), "associated");
});

test("只要有一条 permit 命中就保持原状态", () => {
  assert.equal(
    lineVerdict(line("associated", [{ id: "88", action: "deny" }, { id: "90", action: "permit" }])),
    "associated",
  );
});

test("分组 permit / deny 数量按策略编号去重统计", () => {
  const rows = [
    line("associated", [{ id: "34", action: "permit" }, { id: "34", action: "permit" }]),
    line("associated", [{ id: "52", action: "permit" }]),
    line("associated", [{ id: "77", action: "deny" }]),
    line("unassociated", []),
  ];
  assert.deepEqual(countPolicyActions(rows), { permit: 2, deny: 1 });
});
