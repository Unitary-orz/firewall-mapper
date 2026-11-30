import type { ParsedConfig } from "./parser/types";
import type { FocusLine } from "./access";
import type { ExportTable } from "./export";
import { aliasFor, type IpAliases } from "./aliases";
import { policyStatusText } from "./policyStatus";

/** 访问关系导出：只把页面当前可见的路径转成表格，不参与匹配。 */
export interface AccessExportContext {
  focusLabel: string;
  focusId: string;
  objectQuery: string;
  hideUnassociated: boolean;
  showDisabled: boolean;
  fileName?: string;
  updatedAt?: Date;
  now?: Date;
}

export function conclusionText(line: FocusLine): string {
  const acts = new Set(line.policies.map((p) => p.action));
  if (line.action === "deny" || acts.has("deny")) return acts.has("permit") ? "部分拒绝" : "拒绝";
  if (line.policies.length > 0) return "放行";
  return "未关联";
}

function natType(line: FocusLine): string {
  const t: string[] = [];
  if (line.nat.length) t.push("DNAT");
  if (line.snat.length) t.push("SNAT");
  return t.length ? t.join(" + ") : "无 NAT";
}

function display(name: string, aliases: IpAliases): string {
  const a = aliasFor(aliases, name);
  return a ? `${a}（${name}）` : name;
}

function addrDetail(name: string, cfg: ParsedConfig): string {
  if (name === "any") return "any";
  const obj = cfg.addresses.find((a) => a.name === name);
  if (obj) return obj.entries.map((e) => e.value).join(", ");
  const grp = cfg.addressGroups.find((g) => g.name === name);
  if (grp) return `组：${grp.members.join(", ")}`;
  return name;
}

const fmt = (d?: Date) =>
  d ? d.toLocaleString("zh-CN", { hour12: false }) : "";

export function buildAccessExportTables(
  lines: FocusLine[],
  cfg: ParsedConfig,
  aliases: IpAliases,
  ctx: AccessExportContext,
): ExportTable[] {
  const main: ExportTable = {
    label: "访问关系",
    headers: [
      "序号", "来源", "来源地址", "NAT 类型", "NAT 规则", "转换后地址", "目的", "目的地址",
      "服务名", "协议/端口", "结论", "命中策略", "策略动作",
    ],
    rows: [],
  };
  const detail: ExportTable = {
    label: "命中策略明细",
    headers: ["路径序号", "来源", "目的", "协议/端口", "策略 ID", "策略源", "策略目的", "策略服务", "动作", "状态", "行号"],
    rows: [],
  };
  const counts = new Map<string, number>();

  lines.forEach((line, i) => {
    const no = i + 1;
    const conclusion = conclusionText(line);
    counts.set(conclusion, (counts.get(conclusion) ?? 0) + 1);
    const natRules = [
      ...line.nat.map((d) => `DNAT #${d.rule.id}`),
      ...line.snat.map((s) => `SNAT #${s.rule.id}`),
    ];
    const translated = [
      ...line.nat.map((d) =>
        `目的→${display(d.rule.translatedPool || "-", aliases)}${d.backendPort && d.backendPort !== d.entryPort ? `:${d.backendPort}` : ""}`,
      ),
      ...line.snat.map((s) =>
        `源→${s.rule.egressInterface ? "出接口地址" : display(s.rule.translatedSrc || "-", aliases)}`,
      ),
    ];
    main.rows.push([
      no,
      display(line.src, aliases),
      addrDetail(line.src, cfg),
      natType(line),
      natRules.join("; "),
      translated.join("; "),
      display(line.dst, aliases),
      addrDetail(line.dst, cfg),
      line.serviceNames.join(", "),
      line.service,
      conclusion,
      line.policies.map((p) => `#${p.id}`).join(", "),
      [...new Set(line.policies.map((p) => p.action))].join(", "),
    ]);
    line.policies.forEach((p) => {
      detail.rows.push([
        no, display(line.src, aliases), display(line.dst, aliases), line.service,
        p.id, display(p.srcAddr, aliases), display(p.dstAddr, aliases), p.service,
        p.action, policyStatusText(p, cfg, ctx.now), p.lineNo,
      ]);
    });
  });

  const info: ExportTable = {
    label: "导出说明",
    headers: ["项目", "内容"],
    rows: [
      ["配置文件", ctx.fileName ?? ""],
      ["配置更新时间", fmt(ctx.updatedAt)],
      ["导出时间", fmt(ctx.now ?? new Date())],
      ["分析入口", `${ctx.focusLabel}：${display(ctx.focusId, aliases)}`],
      ["对象筛选", ctx.objectQuery.trim() || "无"],
      ["未关联策略路径", ctx.hideUnassociated ? "已隐藏（不导出）" : "包含"],
      ["已禁用 NAT", ctx.showDisabled ? "包含" : "已隐藏"],
      ["路径总数", lines.length],
      ...["放行", "拒绝", "部分拒绝", "未关联"].map((k) => [`其中${k}`, counts.get(k) ?? 0] as [string, number]),
      ["说明", "已禁用或已过期的策略不参与关联；结论按命中策略动作判断。"],
    ],
  };
  return [main, detail, info];
}
