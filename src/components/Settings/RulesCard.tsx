"use client";

import { useEffect, useState, useTransition } from "react";
import { Icon } from "../ui/Icon";
import { SettingsCard, Input } from "./Card";

type Rule = {
  id: number;
  prose: string;
  status: "active" | "pending" | "rejected";
  source: "user" | "ai";
  created_at: string;
};

export function RulesCard() {
  const [active, setActive] = useState<Rule[]>([]);
  const [pending, setPending] = useState<Rule[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, startTransition] = useTransition();
  const [synthesizing, setSynthesizing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = async () => {
    const [a, p] = await Promise.all([
      fetch("/api/rules?status=active").then((r) => r.json()),
      fetch("/api/rules?status=pending").then((r) => r.json()),
    ]);
    setActive(a as Rule[]);
    setPending(p as Rule[]);
  };

  useEffect(() => {
    load();
  }, []);

  const add = () => {
    const prose = draft.trim();
    if (!prose) return;
    startTransition(async () => {
      const res = await fetch("/api/rules", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prose }),
      });
      if (res.ok) {
        setDraft("");
        await load();
      } else {
        setToast("Failed to add rule");
        setTimeout(() => setToast(null), 1500);
      }
    });
  };

  const remove = (id: number) => {
    startTransition(async () => {
      await fetch(`/api/rules?id=${id}`, { method: "DELETE" });
      await load();
    });
  };

  const setStatus = (id: number, status: "active" | "rejected") => {
    startTransition(async () => {
      await fetch("/api/rules", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      await load();
    });
  };

  const synthesize = () => {
    setSynthesizing(true);
    fetch("/api/synthesize-rules", { method: "POST" })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        setToast(
          r.ok
            ? `${j.proposed ?? 0} new suggestion${(j.proposed ?? 0) === 1 ? "" : "s"}`
            : `Failed: ${j.error ?? r.statusText}`,
        );
        load();
      })
      .catch((err) => setToast(`Failed: ${err.message}`))
      .finally(() => {
        setSynthesizing(false);
        setTimeout(() => setToast(null), 3000);
      });
  };

  return (
    <SettingsCard
      icon="brain"
      eyebrow="Section 7"
      title="Extraction rules"
      subtitle="Plain-English rules the AI applies when extracting data from new documents. Edit as you discover patterns."
      footer={
        <>
          <div className="flex items-center gap-2 mr-auto">
            <button
              type="button"
              onClick={synthesize}
              disabled={synthesizing || busy}
              className="btn-ghost border border-[var(--border-2)] px-3 py-2 rounded-md text-[13px] flex items-center gap-1"
            >
              <Icon name="refresh" size={14} />
              {synthesizing ? "Synthesizing…" : "Synthesize from corrections"}
            </button>
            {toast && (
              <span
                className="text-[12px]"
                style={{
                  color: toast.startsWith("Failed")
                    ? "var(--danger)"
                    : "var(--ink-2)",
                }}
              >
                {toast}
              </span>
            )}
          </div>
        </>
      }
    >
      <div>
        <div className="flex gap-2 mb-3">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            placeholder="e.g. any payslip from Coles → owner Sam"
          />
          <button
            type="button"
            onClick={add}
            disabled={busy || !draft.trim()}
            className="btn-primary px-4 py-2 rounded-md text-[13px]"
          >
            Add
          </button>
        </div>

        {active.length === 0 ? (
          <div className="text-[12px] text-[var(--ink-3)] py-2">No rules yet.</div>
        ) : (
          <ul className="space-y-1.5">
            {active.map((r) => (
              <li
                key={r.id}
                className="flex items-start justify-between gap-2 text-[13px] px-3 py-2 rounded-md bg-[var(--surface)]"
              >
                <span className="min-w-0 break-words">
                  {r.prose}
                  {r.source === "ai" && (
                    <span className="ml-2 text-[10px] font-mono uppercase tracking-wider text-[var(--ink-3)]">
                      AI
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => remove(r.id)}
                  className="text-[var(--ink-3)] hover:text-[var(--danger)] shrink-0"
                  aria-label="remove"
                >
                  <Icon name="trash" size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {pending.length > 0 && (
        <div className="border-t border-[var(--border)] pt-4">
          <div className="eyebrow mb-2">Pending AI suggestions</div>
          <ul className="space-y-1.5">
            {pending.map((r) => (
              <li
                key={r.id}
                className="flex items-start justify-between gap-2 text-[13px] px-3 py-2 rounded-md border border-[var(--border)] bg-white"
              >
                <span className="min-w-0 break-words">{r.prose}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStatus(r.id, "active")}
                    className="text-[12px] font-medium text-[var(--success)] hover:underline"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus(r.id, "rejected")}
                    className="text-[12px] font-medium text-[var(--ink-3)] hover:text-[var(--danger)]"
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </SettingsCard>
  );
}
