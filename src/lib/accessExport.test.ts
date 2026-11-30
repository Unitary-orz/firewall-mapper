import test from "node:test";
import assert from "node:assert/strict";
import type { FocusLine } from "./access";
import type { ParsedConfig, PolicyRule } from "./parser/types";
import { buildAccessExportTables, conclusionText } from "./accessExport";
import { filterAccessLinesByAssociation } from "./accessFilters";

const cfg = { addresses: [], addressGroups: [], schedules: [], policies: [] } as unknown as ParsedConfig;
const pol = (id: string, action: string) =>
  ({ id, action, srcAddr: "a", dstAddr: "b", service: "https", disabled: false, lineNo: 1, schedule: "" }) as unknown as PolicyRule;
const line = (key: string, policies: PolicyRule[], nat = false): FocusLine =>
  ({
    key, src: "a", dst: "b", proto: "tcp", port: "443", service: "tcp/443", serviceNames: ["https"],
    action: policies.length ? "associated" : "unassociated", policies,
    nat: nat ? [{ rule: { id: "7", translatedPool: "10.0.0.1" }, entryPort: "443", backendPort: "443" }] : [],
    snat: [], coverageKind: "ok",
  }) as unknown as FocusLine;
const ctx = { focusLabel: "目的", focusId: "b", objectQuery: "", hideUnassociated: true, showDisabled: false };

test("隐藏未关联时导出不含未关联路径", () => {
  const visible = filterAccessLinesByAssociation([line("1", [pol("1", "permit")]), line("2", [])], true);
  const [main] = buildAccessExportTables(visible, cfg, {}, ctx);
  assert.equal(main!.rows.length, 1);
  assert.ok(main!.rows.every((r) => r[10] !== "未关联"));
});

test("多条命中策略在明细表逐条展开", () => {
  const [, detail] = buildAccessExportTables([line("1", [pol("1", "permit"), pol("2", "deny")])], cfg, {}, ctx);
  assert.deepEqual(detail!.rows.map((r) => r[4]), ["1", "2"]);
});

test("NAT 类型与结论", () => {
  const [main] = buildAccessExportTables([line("1", [pol("1", "permit")], true)], cfg, {}, ctx);
  assert.equal(main!.rows[0]![3], "DNAT");
  assert.equal(conclusionText(line("x", [pol("1", "deny")])), "拒绝");
  assert.equal(conclusionText(line("x", [])), "未关联");
});
