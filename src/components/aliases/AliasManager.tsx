import { useState } from "react";
import { Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { normalizeIp, removeIpAlias, setIpAlias, useIpAliases } from "@/lib/aliases";

/** 新增 / 修改一条自定义名称的表单；ip 传入时预填。 */
export function AliasForm({ ip: initialIp = "", onDone }: { ip?: string; onDone?: () => void }) {
  const aliases = useIpAliases();
  const [ip, setIp] = useState(initialIp);
  const [name, setName] = useState(aliases[normalizeIp(initialIp) ?? ""] ?? "");
  const valid = normalizeIp(ip);
  return (
    <form
      className="grid grid-cols-1 gap-2 sm:grid-cols-[9rem_minmax(0,1fr)_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || !name.trim()) return;
        setIpAlias(ip, name);
        if (!initialIp) {
          setIp("");
          setName("");
        }
        onDone?.();
      }}
    >
      <Input
        aria-label="IP"
        placeholder="172.23.51.138"
        value={ip}
        onChange={(e) => setIp(e.target.value)}
        className="h-8 font-mono text-xs"
      />
      <Input
        aria-label="自定义名称"
        placeholder="如：防火墙内网IP"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="h-8 text-xs"
      />
      <Button type="submit" size="sm" className="h-8" disabled={!valid || !name.trim()}>
        保存
      </Button>
      {ip && !valid && (
        <div className="text-xs text-destructive sm:col-span-3">请输入单个 IPv4 地址</div>
      )}
    </form>
  );
}

export function AliasManager() {
  const aliases = useIpAliases();
  const list = Object.entries(aliases).sort(([a], [b]) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          className="h-9 shrink-0 gap-1.5 px-2 text-xs text-muted-foreground"
          title="自定义名称"
        >
          <Tag className="h-3.5 w-3.5" />
          <span>自定义名称</span>
          {list.length > 0 && (
            <span className="ml-0.5 rounded bg-primary/15 px-1 text-[10px] font-medium text-primary">
              {list.length}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>自定义名称</DialogTitle>
          <DialogDescription>
            给单个 IP 起名，全站优先显示该名称；只影响显示，不改变任何匹配与统计。保存在本机浏览器。
          </DialogDescription>
        </DialogHeader>
        <AliasForm />
        <div className="max-h-80 space-y-1 overflow-y-auto">
          {list.length === 0 && (
            <div className="py-4 text-center text-xs text-muted-foreground">还没有自定义名称</div>
          )}
          {list.map(([ip, name]) => (
            <div
              key={ip}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded border border-border px-2 py-1.5"
            >
              <div className="min-w-0">
                <div className="truncate text-sm">{name}</div>
                <div className="font-mono text-[11px] text-muted-foreground">{ip}</div>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 shrink-0"
                aria-label={`删除 ${ip} 的名称`}
                onClick={() => removeIpAlias(ip)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
