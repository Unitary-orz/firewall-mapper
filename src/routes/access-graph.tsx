import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useConfigStore } from "@/lib/store";
import type { CrossRef } from "@/lib/parser";
import { EmptyConfig } from "@/components/EmptyConfig";
import { Badge, LineLink } from "@/components/DataTable";
import {
  useShowFullPortRange,
  useShowLineNumbers,
  useShowPolicyZone,
  useShowDisabled,
  useHideUnassociated,
  useShowFocusStats,
} from "@/lib/uiPrefs";
import React, { useEffect, useMemo, useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowRight, Check, ChevronsUpDown, ChevronDown, X, Layers, Search } from "lucide-react";
import {
  getFlows,
  getFocusLines,
  classifyIntermediary,
  CAT_LABEL,
  focusCandidates,
  filterLinesByFocus,
  isIpLiteral,
  type FocusLine,
  type FocusType,
  type FocusCandidate,
  type FlowDnatEntry,
} from "@/lib/access";
import { ObjectName } from "@/components/ObjectPreview";
import { cn } from "@/lib/utils";

import { groupBy, FocusLineStack, FocusLineHead, NodeChip, SvcChip } from "@/components/access/FocusRows";
import { countPolicyActions, lineVerdict } from "@/components/access/portPresentation";
import {
  countUnassociatedLines,
  filterAccessLinesByAssociation,
  filterAccessLinesByObject,
} from "@/lib/accessFilters";
import { buildAccessExportTables } from "@/lib/accessExport";
import { downloadExcel } from "@/lib/export";
import { useIpAliases } from "@/lib/aliases";
import { Download } from "lucide-react";
interface SearchParams {
  focus?: FocusType;
  id?: string;
  // legacy params (migrated on mount)
  src?: string;
  dst?: string;
  svc?: string;
  /** Service focus grouping: by destination (default) or by source. */
  group?: "src" | "dst";
}

export const Route = createFileRoute("/access-graph")({
  head: () => ({
    meta: [
      { title: "访问路径分析 · 防火墙配置审计台" },
      {
        name: "description",
        content: "三入口（源/目的/服务）+ 横向 Focus Graph，按 FlowGroup 聚合策略与 NAT。",
      },
      { property: "og:title", content: "访问路径分析 · 防火墙配置审计台" },
      {
        property: "og:description",
        content: "三入口（源/目的/服务）+ 横向 Focus Graph，按 FlowGroup 聚合策略与 NAT。",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): SearchParams => {
    const f = s.focus;
    return {
      focus: f === "src" || f === "dst" || f === "svc" ? f : undefined,
      id: typeof s.id === "string" ? s.id : undefined,
      src: typeof s.src === "string" ? s.src : undefined,
      dst: typeof s.dst === "string" ? s.dst : undefined,
      svc: typeof s.svc === "string" ? s.svc : undefined,
      group: s.group === "src" ? "src" : undefined,
    };
  },
  component: AccessGraphPage,
});

const FOCUS_LABEL: Record<FocusType, string> = {
  src: "源",
  dst: "目的",
  svc: "服务",
};

const FOCUS_PLACEHOLDER: Record<FocusType, string> = {
  src: "搜索源对象或输入 IP",
  dst: "搜索目的对象或输入 IP",
  svc: "搜索服务端口，如 tcp/443",
};

function AccessGraphPage() {
  const { cfg, xr, updatedAt } = useConfigStore();
  const aliases = useIpAliases();
  const search = useSearch({ from: "/access-graph" });
  const navigate = useNavigate({ from: "/access-graph" });

  const focus: FocusType = search.focus ?? "dst";
  const id = search.id ?? "";

  // legacy params → migrate once
  useEffect(() => {
    if (search.focus || (!search.src && !search.dst && !search.svc)) return;
    const migrated: { focus: FocusType; id: string } | null = search.dst
      ? { focus: "dst", id: search.dst }
      : search.src
        ? { focus: "src", id: search.src }
        : search.svc
          ? { focus: "svc", id: search.svc }
          : null;
    if (!migrated) return;
    navigate({
      search: { focus: migrated.focus, id: migrated.id },
      replace: true,
    });
  }, [search, navigate]);

  const setFocus = (next: FocusType) => {
    if (next === focus) return;
    navigate({ search: { focus: next, id: undefined }, replace: true });
  };
  const setId = (next: string) => {
    navigate({
      search: { focus, id: next && next.length > 0 ? next : undefined },
      replace: true,
    });
  };

  const [showDisabled] = useShowDisabled();
  const [hideUnassociated, setHideUnassociated] = useHideUnassociated();
  const [showFocusStats] = useShowFocusStats();
  const [objectQuery, setObjectQuery] = useState("");
  const allLines = useMemo(
    () => (cfg ? getFocusLines(cfg, showDisabled) : []),
    [cfg, showDisabled],
  );
  const statsLines = useMemo(
    () => filterAccessLinesByAssociation(allLines, hideUnassociated),
    [allLines, hideUnassociated],
  );
  const candidates = useMemo(() => focusCandidates(statsLines, focus), [statsLines, focus]);
  const focusedLines = useMemo(
    () => (cfg ? filterLinesByFocus(allLines, focus, id, cfg) : []),
    [allLines, focus, id, cfg],
  );
  const objectFiltered = useMemo(
    () => filterAccessLinesByObject(focusedLines, objectQuery, cfg ?? undefined),
    [focusedLines, objectQuery, cfg],
  );
  const unassociatedCount = useMemo(() => countUnassociatedLines(objectFiltered), [objectFiltered]);
  const lines = useMemo(
    () => filterAccessLinesByAssociation(objectFiltered, hideUnassociated),
    [objectFiltered, hideUnassociated],
  );

  if (!cfg) return <EmptyConfig />;

  const exportExcel = () => {
    const tables = buildAccessExportTables(lines, cfg, aliases, {
      focusLabel: FOCUS_LABEL[focus],
      focusId: id,
      objectQuery,
      hideUnassociated,
      showDisabled,
      fileName: cfg.meta.fileName,
      updatedAt,
    });
    const d = new Date();
    const date = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    const safe = id.replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 40);
    downloadExcel(`访问关系_${safe}_${date}.xlsx`, tables);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold sm:text-2xl">访问路径分析</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          选择一个源、目的或服务，查看其访问路径与关联策略。
        </p>
      </div>

      <div className="rounded-lg border border-border bg-card p-2.5 sm:p-3">
        <FocusTabs focus={focus} onChange={setFocus} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <FocusPicker
            focus={focus}
            value={id}
            options={candidates}
            onChange={setId}
            xr={xr}
            showCounts={showFocusStats}
          />
          {id && (
            <span className="text-xs text-muted-foreground">
              显示 <b className="text-foreground">{lines.length}</b>
              {(objectQuery.trim() || hideUnassociated) && ` / ${focusedLines.length}`} 条 FlowGroup
              {hideUnassociated && unassociatedCount > 0 && ` · 已隐藏未关联 ${unassociatedCount}`}
            </span>
          )}
          {showFocusStats && (
            <span
              className="ml-auto text-xs text-muted-foreground"
              title={hideUnassociated ? "候选统计已排除未关联策略的访问路径" : undefined}
            >
              候选 {candidates.length} · {hideUnassociated ? "当前" : "全量"} FlowGroup{" "}
              {statsLines.length}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="筛选来源或目的对象"
            placeholder="筛选对象 / IP"
            value={objectQuery}
            onChange={(event) => setObjectQuery(event.target.value)}
            className="h-10 pl-8 pr-8 text-base sm:h-9 sm:text-xs"
          />
          {objectQuery && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="清除对象筛选"
              title="清除对象筛选"
              onClick={() => setObjectQuery("")}
              className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
        <label
          className={cn(
            "flex min-h-10 w-full cursor-pointer select-none items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors sm:ml-auto sm:w-auto sm:justify-start",
            hideUnassociated
              ? "border-primary/40 bg-primary/5 text-foreground"
              : "border-border bg-background text-muted-foreground hover:border-foreground/25 hover:text-foreground",
          )}
          title={
            hideUnassociated
              ? `取消勾选后恢复显示 ${unassociatedCount} 条未关联策略的访问路径`
              : `勾选后隐藏 ${unassociatedCount} 条未关联策略的访问路径`
          }
        >
          <span className="flex items-center gap-2">
            <Checkbox
              aria-label="隐藏未关联策略"
              checked={hideUnassociated}
              onCheckedChange={(checked) => setHideUnassociated(checked === true)}
            />
            <span className="font-medium">隐藏未关联策略</span>
          </span>
          {unassociatedCount > 0 && (
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-[10px] tabular-nums",
                hideUnassociated ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
              )}
            >
              {unassociatedCount}
            </span>
          )}
        </label>
        <Button
          type="button"
          variant="outline"
          className="h-10 sm:h-9"
          disabled={!id || lines.length === 0}
          title={id ? `按当前筛选导出 ${lines.length} 条访问路径` : "先选择一个分析对象"}
          onClick={exportExcel}
        >
          <Download className="mr-1.5 h-3.5 w-3.5" />
          导出 Excel
        </Button>
      </div>

      {!id ? (
        <FocusEmpty
          focus={focus}
          candidates={candidates}
          onPick={setId}
          showCounts={showFocusStats}
        />
      ) : (
        <FocusGraph
          focus={focus}
          id={id}
          lines={lines}
          filteredOut={
            focusedLines.length > 0 &&
            (objectQuery.trim().length > 0 || (hideUnassociated && unassociatedCount > 0))
          }
          onClearFilters={() => {
            setObjectQuery("");
            setHideUnassociated(false);
          }}
        />
      )}
    </div>
  );
}

// ---------- top tabs ----------

function FocusTabs({ focus, onChange }: { focus: FocusType; onChange: (f: FocusType) => void }) {
  const tabs: { id: FocusType; label: string; hint: string }[] = [
    { id: "src", label: "Source", hint: "一个来源的访问面" },
    { id: "dst", label: "Destination", hint: "一个目的的暴露面" },
    { id: "svc", label: "Service", hint: "一个端口的暴露范围" },
  ];
  return (
    <div className="grid w-full grid-cols-3 rounded-lg border border-border bg-secondary/30 p-1 sm:inline-flex sm:w-auto">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={cn(
            "flex min-w-0 flex-col items-center rounded-md px-1.5 py-2 text-center transition sm:items-start sm:px-3 sm:py-1.5 sm:text-left",
            focus === t.id
              ? "bg-background shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span className="text-sm font-medium">{t.label}</span>
          <span className="text-[10px] text-muted-foreground">{t.hint}</span>
        </button>
      ))}
    </div>
  );
}

// ---------- focus picker (top single-select) ----------

function FocusPicker({
  focus,
  value,
  options,
  onChange,
  xr,
  showCounts = true,
}: {
  focus: FocusType;
  value: string;
  options: FocusCandidate[];
  onChange: (v: string) => void;
  xr?: CrossRef | null;
  showCounts?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const filtered = options.filter((o) => {
    const q = query.toLowerCase();
    if (o.id.toLowerCase().includes(q)) return true;
    // if query is IP literal, also match candidates whose object names contain this IP (via xr.ipToNames)
    if ((isIpLiteral(query) || /^[a-z]+\//i.test(query)) && xr) {
      const names = xr.ipToNames.get(query) ?? [];
      if (names.includes(o.id)) return true;
    }
    return false;
  });
  const showLiteral =
    query.length > 0 &&
    !options.some((o) => o.id === query) &&
    (isIpLiteral(query) || /^[a-z]+\/\d+/i.test(query));

  return (
    <div className="flex w-full min-w-0 items-center gap-1 sm:w-auto sm:flex-none">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="h-10 min-w-0 flex-1 justify-between px-3 font-mono text-xs sm:w-72 sm:flex-none"
          >
            <span className={cn("min-w-0 truncate", !value && "text-muted-foreground")}>
              {value || `选择${FOCUS_LABEL[focus]}…`}
            </span>
            <ChevronsUpDown className="ml-2 h-3 w-3 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[calc(100vw-1.5rem)] max-w-80 p-0" collisionPadding={8}>
          <Command shouldFilter={false}>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder={FOCUS_PLACEHOLDER[focus]}
              className="h-10 text-base sm:text-xs"
            />
            <CommandList>
              <CommandEmpty className="py-4 text-xs">没有符合的选项</CommandEmpty>
              {showLiteral && (
                <CommandGroup heading="字面值">
                  <CommandItem
                    value={query}
                    onSelect={() => {
                      onChange(query);
                      setOpen(false);
                      setQuery("");
                    }}
                    className="text-xs"
                  >
                    <Check className="mr-2 h-3.5 w-3.5 opacity-0" />
                    使用 <span className="ml-1 font-mono">{query}</span>
                  </CommandItem>
                </CommandGroup>
              )}
              <CommandGroup heading={`候选 (${filtered.length})`}>
                {filtered.map((o) => (
                  <CommandItem
                    key={o.id}
                    value={o.id}
                    onSelect={() => {
                      onChange(o.id === value ? "" : o.id);
                      setOpen(false);
                      setQuery("");
                    }}
                    className="text-xs"
                  >
                    <Check
                      className={cn(
                        "mr-2 h-3.5 w-3.5",
                        value === o.id ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span
                      className={cn("flex-1 font-mono", o.id === "any" && "text-muted-foreground")}
                    >
                      {o.id}
                    </span>
                    {showCounts && (
                      <span className="ml-2 text-[10px] text-muted-foreground">{o.count}</span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {value && (
        <Button
          size="icon"
          variant="ghost"
          className="h-9 w-9 shrink-0"
          aria-label="清除当前焦点"
          onClick={() => onChange("")}
          title="清除"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}

// ---------- empty state with quick-pick ----------

function FocusEmpty({
  focus,
  candidates,
  onPick,
  showCounts = true,
}: {
  focus: FocusType;
  candidates: FocusCandidate[];
  onPick: (v: string) => void;
  showCounts?: boolean;
}) {
  const top = candidates.filter((c) => c.id !== "any").slice(0, 12);
  return (
    <div className="rounded-lg border border-dashed border-border bg-card p-5 sm:p-8">
      <p className="text-center text-sm text-muted-foreground">
        选择一个 <b>{FOCUS_LABEL[focus]}</b>
      </p>
      {top.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-center text-xs text-muted-foreground">常用候选</div>
          <div className="mx-auto flex max-w-3xl flex-wrap justify-center gap-1.5">
            {top.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onPick(c.id)}
                className="rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs hover:border-primary/50 hover:bg-primary/5"
              >
                {c.id}
                {showCounts && (
                  <span className="ml-1.5 text-[10px] text-muted-foreground">{c.count}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- focus graph dispatcher ----------

function FocusGraph({
  focus,
  id,
  lines,
  filteredOut,
  onClearFilters,
}: {
  focus: FocusType;
  id: string;
  lines: FocusLine[];
  filteredOut: boolean;
  onClearFilters: () => void;
}) {
  if (lines.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
        {filteredOut ? (
          <div className="space-y-3">
            <p>当前筛选下没有匹配的访问路径。</p>
            <Button size="sm" variant="outline" onClick={onClearFilters}>
              清除筛选
            </Button>
          </div>
        ) : (
          <>
            所选 <b className="font-mono">{id}</b> 没有任何 FlowGroup。
          </>
        )}
      </div>
    );
  }
  if (focus === "dst") return <DstFocusView dst={id} lines={lines} />;
  if (focus === "src") return <SrcFocusView src={id} lines={lines} />;
  return <SvcFocusView svc={id} lines={lines} />;
}

// ---------- Source focus: grouped by dst ----------

function SrcFocusView({ src, lines }: { src: string; lines: FocusLine[] }) {
  const byDst = useMemo(() => groupBy(lines, (l) => l.dst), [lines]);
  return (
    <div className="space-y-3">
      <FocusHeader anchor={{ name: src, role: "src" }} count={lines.length} lines={lines} />
      {[...byDst.entries()].map(([dst, rows]) => (
        <FocusCard key={dst}>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>目的</span>
            <NodeChip name={dst} role="dst" />
            <GroupSummary rows={rows} />
          </div>
          <FocusLineHead />
          <FocusLineStack rows={sortRows(rows)} hideSrc={false} mutedDst />
        </FocusCard>
      ))}
    </div>
  );
}

function GroupSummary({ rows }: { rows: FocusLine[] }) {
  const total = rows.length;
  const natRows = rows.filter((r) => r.nat.length > 0).length;
  const snatRows = rows.filter((r) => r.snat.length > 0).length;
  const denyRows = rows.filter((r) => lineVerdict(r) === "deny").length;
  // A row whose every hit is deny is a denied path, so it must not also count
  // as 已关联 in the same summary.
  const associatedRows = rows.filter(
    (r) => r.policies.length > 0 && lineVerdict(r) !== "deny",
  ).length;
  const unassociatedRows = rows.filter((r) => r.policies.length === 0).length;
  const { permit, deny } = countPolicyActions(rows);
  const parts: { label: string; cls?: string }[] = [{ label: `${total} 条` }];
  if (natRows > 0)
    parts.push({ label: `DNAT ${natRows}`, cls: "text-amber-700 dark:text-amber-300" });
  if (snatRows > 0)
    parts.push({ label: `SNAT ${snatRows}`, cls: "text-amber-700 dark:text-amber-300" });
  if (associatedRows > 0)
    parts.push({
      label: `已关联 ${associatedRows}`,
      cls: "text-emerald-700 dark:text-emerald-300",
    });
  if (unassociatedRows > 0)
    parts.push({
      label: `未关联 ${unassociatedRows}`,
      cls: "text-amber-700 dark:text-amber-300 font-medium",
    });
  if (permit > 0)
    parts.push({ label: `permit ${permit}`, cls: "text-emerald-700 dark:text-emerald-300" });
  if (deny > 0) parts.push({ label: `deny ${deny}`, cls: "text-destructive" });
  if (denyRows > 0)
    parts.push({ label: `拒绝路径 ${denyRows}`, cls: "text-destructive" });
  return (
    <span
      className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground sm:ml-auto"
      title="permit / deny 按本组命中策略去重统计；DNAT 按转换后目的与服务关联，SNAT 按转换前源、目的与服务关联"
    >
      {parts.map((p, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className="opacity-40">·</span>}
          <span className={p.cls}>{p.label}</span>
        </React.Fragment>
      ))}
    </span>
  );
}

// ---------- Destination focus: multi-source fan-in ----------

function DstFocusView({ dst, lines }: { dst: string; lines: FocusLine[] }) {
  const bySrc = useMemo(() => groupBy(lines, (l) => l.src), [lines]);
  return (
    <div className="space-y-3">
      <FocusHeader anchor={{ name: dst, role: "dst" }} count={lines.length} lines={lines} />
      {[...bySrc.entries()].map(([src, rows]) => (
        <FocusCard key={src}>
          <div className="mb-2 flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="shrink-0">来源</span>
            <NodeChip name={src} role="src" />
            <GroupSummary rows={rows} />
          </div>
          <FocusLineHead />
          <FocusLineStack rows={sortRows(rows)} mutedDst />
        </FocusCard>
      ))}
    </div>
  );
}

// ---------- Service focus: grouped by dst ----------

function SvcFocusView({ svc, lines }: { svc: string; lines: FocusLine[] }) {
  const search = useSearch({ from: "/access-graph" });
  const navigate = useNavigate({ from: "/access-graph" });
  const groupKey: "src" | "dst" = search.group === "src" ? "src" : "dst";
  const groups = useMemo(() => groupBy(lines, (l) => l[groupKey]), [lines, groupKey]);
  const dstCount = useMemo(() => new Set(lines.map((l) => l.dst)).size, [lines]);
  const srcCount = useMemo(() => new Set(lines.map((l) => l.src)).size, [lines]);
  const serviceNames = useMemo(
    () => [...new Set(lines.flatMap((line) => line.serviceNames))],
    [lines],
  );
  const setGroup = (g: "src" | "dst") =>
    navigate({
      to: ".",
      search: (prev) => ({ ...prev, group: g === "src" ? "src" : undefined }),
      replace: true,
    });
  return (
    <div className="space-y-3">
      <FocusHeader
        anchor={{ name: svc, role: "svc" }}
        count={lines.length}
        serviceNames={serviceNames}
        lines={lines}
      />
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>
          {dstCount} 个目的 · {srcCount} 个来源
        </span>
        <div role="group" aria-label="分组方式" className="inline-flex rounded-md border p-0.5 sm:ml-auto">
          {(
            [
              ["dst", "按目的"],
              ["src", "按来源"],
            ] as const
          ).map(([g, label]) => (
            <button
              key={g}
              type="button"
              aria-pressed={groupKey === g}
              onClick={() => setGroup(g)}
              className={`rounded px-2 py-0.5 ${
                groupKey === g
                  ? "bg-secondary font-medium text-foreground"
                  : "hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {[...groups.entries()].map(([key, rows]) => (
        <FocusCard key={key}>
          <div className="mb-2 flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="shrink-0">{groupKey === "dst" ? "目的" : "来源"}</span>
            <NodeChip name={key} role={groupKey} />
            <GroupSummary rows={rows} />
          </div>
          <FocusLineHead />
          <FocusLineStack rows={sortRows(rows)} hideSrc={false} mutedDst={groupKey === "dst"} noFold />
        </FocusCard>
      ))}
    </div>
  );
}

// ---------- shared atoms ----------

function FocusHeader({
  anchor,
  count,
  serviceNames = [],
  lines = [],
}: {
  anchor: { name: string; role: "src" | "dst" | "svc" };
  count: number;
  serviceNames?: string[];
  lines?: FocusLine[];
}) {
  const { permit, deny } = countPolicyActions(lines);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
      <span className="shrink-0 text-muted-foreground">当前焦点</span>
      {anchor.role === "svc" ? (
        <SvcChip svc={anchor.name} names={serviceNames} />
      ) : (
        <NodeChip name={anchor.name} role={anchor.role} />
      )}
      <span className="text-xs text-muted-foreground">· {count} 条 FlowGroup</span>
      {(permit > 0 || deny > 0) && (
        <span
          className="flex items-center gap-1.5 text-[11px] text-muted-foreground"
          title="permit / deny 按命中策略去重统计"
        >
          {permit > 0 && (
            <span className="text-emerald-700 dark:text-emerald-300">permit {permit}</span>
          )}
          {permit > 0 && deny > 0 && <span className="opacity-40">·</span>}
          {deny > 0 && <span className="text-destructive">deny {deny}</span>}
        </span>
      )}
    </div>
  );
}

function FocusCard({ children }: { children: React.ReactNode }) {
  return (
    <article className="rounded-lg border border-border bg-card p-2 sm:p-3">{children}</article>
  );
}

const COLLAPSE_THRESHOLD = 12;

function sortRows(rows: FocusLine[]): FocusLine[] {
  const score = (l: FocusLine) => {
    const v = lineVerdict(l);
    return v === "unassociated"
      ? 0
      : v === "deny"
        ? 1
        : v === "associated"
          ? 2
          : v === "permit"
            ? 3
            : 4;
  };
  return [...rows].sort(
    (a, b) =>
      score(a) - score(b) ||
      a.proto.localeCompare(b.proto) ||
      a.port.localeCompare(b.port) ||
      a.src.localeCompare(b.src),
  );
}
