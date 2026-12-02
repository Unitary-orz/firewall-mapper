import { useEffect, useState } from "react";
import { ChevronRight, Sparkles, TrendingUp, Wrench } from "lucide-react";
import type { ChangelogEntry } from "@/lib/changelog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { APP_VERSION, CHANGELOG } from "@/lib/changelog";

const SEEN_KEY = "cfg.seenVersion";

const groups = [
  { key: "added", label: "新增", Icon: Sparkles, tone: "text-emerald-600 bg-emerald-500/10", dot: "bg-emerald-500" },
  { key: "improved", label: "改进", Icon: TrendingUp, tone: "text-sky-600 bg-sky-500/10", dot: "bg-sky-500" },
  { key: "fixed", label: "修复", Icon: Wrench, tone: "text-amber-600 bg-amber-500/10", dot: "bg-amber-500" },
] as const;

export function ChangelogDialog() {
  const [unseen, setUnseen] = useState(false);
  useEffect(() => {
    try {
      setUnseen(localStorage.getItem(SEEN_KEY) !== APP_VERSION);
    } catch {
      /* ignore */
    }
  }, []);

  const onOpenChange = (open: boolean) => {
    if (open && unseen) {
      setUnseen(false);
      try {
        localStorage.setItem(SEEN_KEY, APP_VERSION);
      } catch {
        /* ignore */
      }
    }
  };

  return (
    <Dialog onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          title="更新说明"
          className="relative shrink-0 rounded-full border px-2 py-0.5 font-mono text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          V{APP_VERSION}
          {unseen && <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-primary" />}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[100dvh] overflow-y-auto sm:max-h-[85vh] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>更新说明</DialogTitle>
        </DialogHeader>
        {CHANGELOG.map((e, i) =>
          i === 0 ? (
            <section key={e.version} className="space-y-4">
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-semibold">V{e.version}</span>
                <span className="text-xs text-muted-foreground">{e.date}</span>
              </div>
              <EntryBody entry={e} />
            </section>
          ) : (
            <details key={e.version} className="group rounded-lg border">
              <summary className="flex cursor-pointer list-none items-baseline gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="size-4 self-center text-muted-foreground transition-transform group-open:rotate-90" />
                <span className="font-semibold">V{e.version}</span>
                <span className="text-xs text-muted-foreground">{e.date}</span>
              </summary>
              <div className="space-y-4 px-3 pb-3">
                <EntryBody entry={e} />
              </div>
            </details>
          ),
        )}
      </DialogContent>
    </Dialog>
  );
}

function EntryBody({ entry: e }: { entry: ChangelogEntry }) {
  return (
    <>
      {groups.map(({ key, label, Icon, tone, dot }) =>
        e[key].length ? (
          <div key={key} className="rounded-lg border p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className={`flex size-7 items-center justify-center rounded-full ${tone}`}>
                <Icon className="size-4" />
              </span>
              <span className="text-sm font-semibold">{label}</span>
              <span className="text-xs text-muted-foreground">{e[key].length}</span>
            </div>
            <ul className="space-y-1.5">
              {e[key].map(({ tag, text }) => (
                <li key={tag} className="flex gap-2 text-sm leading-relaxed">
                  <span className={`mt-2 size-1.5 shrink-0 rounded-full ${dot}`} />
                  <span className="min-w-0">
                    <span className="font-semibold text-foreground">{tag}：</span>
                    {text}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </>
  );
}
