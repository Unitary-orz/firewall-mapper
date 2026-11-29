import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getShare } from "@/lib/shares.functions";
import { useConfigStore } from "@/lib/store";

export const Route = createFileRoute("/share/$token")({
  head: () => ({
    meta: [
      { title: "查看分享的防火墙配置" },
      { name: "description", content: "输入访问密码，在有效期内查看他人分享的防火墙配置。" },
      { property: "og:title", content: "查看分享的防火墙配置" },
      { property: "og:description", content: "输入访问密码，在有效期内查看他人分享的防火墙配置。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SharePage,
});

const MSG: Record<string, string> = {
  invalid: "链接已过期或无效",
  wrong: "密码错误",
  locked: "密码错误次数过多，链接已锁定",
};

function SharePage() {
  const { token } = Route.useParams();
  const fetchShare = useServerFn(getShare);
  const { loadShared } = useConfigStore();
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [dead, setDead] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await fetchShare({ data: { token, password: pw } });
      if (r.ok) {
        loadShared(
          r.content,
          r.fileName ?? undefined,
          r.configUpdatedAt ? new Date(r.configUpdatedAt) : undefined,
          new Date(r.expiresAt),
        );
        void navigate({ to: "/" });
        return;
      }
      if (r.reason === "password") setErr("请输入访问密码");
      else setErr(MSG[r.reason] ?? "无法打开");
      if (r.reason === "invalid" || r.reason === "locked") setDead(true);
    } catch {
      setErr("网络错误，请重试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-10 max-w-sm rounded-lg border border-border bg-card p-6">
      <div className="mb-4 flex items-center gap-2 text-base font-semibold">
        <Lock className="h-4 w-4" /> 分享的配置
      </div>
      {dead ? (
        <p className="text-sm text-muted-foreground">{err}</p>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <Input
            type="password"
            autoFocus
            placeholder="访问密码"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          {err && <p className="text-xs text-destructive">{err}</p>}
          <Button type="submit" className="w-full" disabled={busy || !pw}>
            {busy ? "验证中…" : "查看配置"}
          </Button>
        </form>
      )}
    </div>
  );
}
