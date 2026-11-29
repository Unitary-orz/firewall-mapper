import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Eye, EyeOff, Shuffle, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useConfigStore } from "@/lib/store";
import { SHARE_DURATIONS, formatRemaining, type ShareDuration } from "@/lib/shareExpiry";
import { createShare, listMyShares, revokeShare } from "@/lib/shares.functions";
import { generateSharePassword } from "@/lib/sharePassword";

const OWNER_KEY = "fw-share-owner-v1";

function getOwnerKey(): string {
  let k = localStorage.getItem(OWNER_KEY);
  if (!k) {
    const b = new Uint8Array(24);
    crypto.getRandomValues(b);
    k = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(OWNER_KEY, k);
  }
  return k;
}

const shareUrl = (token: string) => `${window.location.origin}/share/${token}`;

function fmtTime(s: string) {
  return new Date(s).toLocaleString("zh-CN", { hour12: false });
}

type Mine = { token: string; fileName: string | null; expiresAt: string; createdAt: string };

export function ShareDialog({ compact = false }: { compact?: boolean }) {
  const { raw, fileName, updatedAt, sharedUntil } = useConfigStore();
  const create = useServerFn(createShare);
  const list = useServerFn(listMyShares);
  const revoke = useServerFn(revokeShare);
  const [open, setOpen] = useState(false);
  const [duration, setDuration] = useState<ShareDuration>("1d");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ token: string; expiresAt: string } | null>(null);
  const [mine, setMine] = useState<Mine[]>([]);

  const refresh = useCallback(async () => {
    try {
      setMine(await list({ data: { ownerKey: getOwnerKey() } }));
    } catch {
      // ignore
    }
  }, [list]);

  useEffect(() => {
    if (open) {
      setResult(null);
      void refresh();
    }
  }, [open, refresh]);

  const copy = async (token: string) => {
    try {
      await navigator.clipboard.writeText(shareUrl(token));
      toast.success("链接已复制，请把密码另行告诉对方");
    } catch {
      toast.error("复制失败，请手动复制");
    }
  };

  const onCreate = async () => {
    if (!raw) return;
    if (password.length < 4) {
      toast.error("访问密码至少 4 位");
      return;
    }
    setBusy(true);
    try {
      const r = await create({
        data: {
          content: raw,
          fileName,
          configUpdatedAt: updatedAt?.toISOString(),
          duration,
          password,
          ownerKey: getOwnerKey(),
        },
      });
      setResult(r);
      void refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "生成失败");
    } finally {
      setBusy(false);
    }
  };

  const onRevoke = async (token: string) => {
    try {
      await revoke({ data: { token, ownerKey: getOwnerKey() } });
      toast.success("已撤销，链接立即失效");
      if (result?.token === token) setResult(null);
      void refresh();
    } catch {
      toast.error("撤销失败");
    }
  };

  if (!raw || sharedUntil) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setPassword("");
          setShowPassword(false);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          className="h-9 shrink-0 gap-1.5 px-2 text-xs text-muted-foreground"
        >
          <Share2 className="h-3.5 w-3.5" />
          {!compact && <span>分享</span>}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>分享当前配置</DialogTitle>
          <DialogDescription>
            对方凭链接和密码在有效期内查看，到期或撤销后自动失效。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">有效期</Label>
            <ToggleGroup
              type="single"
              variant="outline"
              value={duration}
              onValueChange={(v) => v && setDuration(v as ShareDuration)}
              className="justify-start"
            >
              {(Object.keys(SHARE_DURATIONS) as ShareDuration[]).map((k) => (
                <ToggleGroupItem key={k} value={k} className="px-4 text-xs">
                  {SHARE_DURATIONS[k].label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="share-pw" className="text-xs">
              访问密码
            </Label>
            <div className="flex min-w-0 items-center gap-2">
              <Input
                id="share-pw"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="至少 4 位，可用随机生成"
                value={password}
                disabled={busy}
                className="min-w-0 flex-1"
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label={showPassword ? "隐藏密码" : "显示密码"}
                title={showPassword ? "隐藏密码" : "显示密码"}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="shrink-0"
                aria-label="生成随机密码（数字加字母）"
                title="生成 10 位数字加字母随机密码"
                disabled={busy}
                onClick={() => {
                  setPassword(generateSharePassword());
                  setShowPassword(true);
                }}
              >
                <Shuffle className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              随机密码为 10 位数字加字母，不含易混字符。
            </p>
          </div>
          <Button className="w-full" disabled={busy} onClick={onCreate}>
            {busy ? "生成中…" : "生成分享链接"}
          </Button>

          {result && (
            <div className="space-y-2 rounded-md border border-border bg-secondary/40 p-3">
              <div className="flex gap-2">
                <Input readOnly value={shareUrl(result.token)} className="h-8 font-mono text-xs" />
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8"
                  onClick={() => copy(result.token)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">到期时间：{fmtTime(result.expiresAt)}</p>
            </div>
          )}

          {mine.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-muted-foreground">我的分享</div>
              <ul className="divide-y divide-border rounded-md border border-border">
                {mine.map((m) => (
                  <li key={m.token} className="flex items-center gap-2 px-3 py-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-mono">{m.fileName ?? "config"}</div>
                      <div className="text-muted-foreground">
                        剩余 {formatRemaining(m.expiresAt)}
                      </div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      title="复制链接"
                      onClick={() => copy(m.token)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive"
                      title="撤销"
                      onClick={() => onRevoke(m.token)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SharedBanner() {
  const { sharedUntil, saveSharedLocally, clear } = useConfigStore();
  if (!sharedUntil) return null;
  return (
    <div className="border-b border-border bg-accent/40">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-2 px-3 py-1.5 text-xs sm:px-4">
        <span className="flex-1">
          正在查看分享的配置，剩余 {formatRemaining(sharedUntil)}，不会覆盖你本地的配置。
        </span>
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs"
          onClick={() => {
            saveSharedLocally();
            toast.success("已保存到本地");
          }}
        >
          保存到本地
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs"
          onClick={() => {
            clear();
            window.location.href = "/";
          }}
        >
          退出
        </Button>
      </div>
    </div>
  );
}
