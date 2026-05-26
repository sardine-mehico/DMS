"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "../ui/Icon";

export interface AIConfigView {
  id: number;
  name: string;
  model: string;
  api_base_url: string;
  api_key_set: boolean;
  rpm: number;
  enabled: boolean;
  is_primary: boolean;
  sort_order: number;
}

type DraftState = {
  name: string;
  model: string;
  api_base_url: string;
  api_key: string;
  rpm: number;
};

const BLANK_DRAFT: DraftState = {
  name: "",
  model: "",
  api_base_url: "",
  api_key: "",
  rpm: 15,
};

export function AISetup({
  initial,
  ruleMinClusterSize,
}: {
  initial: AIConfigView[];
  ruleMinClusterSize: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [cluster, setCluster] = useState<number>(ruleMinClusterSize);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<DraftState>(BLANK_DRAFT);
  // Per-card pending key edits (string keyed by config id; "" means unchanged).
  const [keyDrafts, setKeyDrafts] = useState<Record<number, string>>({});
  const [testStatus, setTestStatus] = useState<Record<string, string>>({});

  const refresh = () => startTransition(() => router.refresh());

  const updateLocal = (id: number, patch: Partial<AIConfigView>) => {
    // Local optimistic mutation; the next refresh will replace this.
    const idx = initial.findIndex((c) => c.id === id);
    if (idx >= 0) Object.assign(initial[idx], patch);
  };

  const toggleEnabled = async (cfg: AIConfigView) => {
    updateLocal(cfg.id, { enabled: !cfg.enabled });
    await fetch(`/api/ai-configs/${cfg.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "set_enabled", enabled: !cfg.enabled }),
    });
    refresh();
  };

  const setPrimary = async (cfg: AIConfigView) => {
    await fetch(`/api/ai-configs/${cfg.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "set_primary" }),
    });
    refresh();
  };

  const move = async (cfg: AIConfigView, dir: "up" | "down") => {
    await fetch(`/api/ai-configs/${cfg.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: dir === "up" ? "move_up" : "move_down" }),
    });
    refresh();
  };

  const remove = async (cfg: AIConfigView) => {
    if (!confirm(`Delete "${cfg.name}"? This cannot be undone.`)) return;
    await fetch(`/api/ai-configs/${cfg.id}`, { method: "DELETE" });
    refresh();
  };

  const save = async (cfg: AIConfigView) => {
    const body: Record<string, unknown> = {
      name: cfg.name,
      model: cfg.model,
      api_base_url: cfg.api_base_url,
      rpm: cfg.rpm,
      enabled: cfg.enabled,
    };
    const newKey = keyDrafts[cfg.id];
    if (newKey && newKey.trim()) body.api_key = newKey.trim();
    const res = await fetch(`/api/ai-configs/${cfg.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setKeyDrafts((s) => ({ ...s, [cfg.id]: "" }));
      setTestStatus((s) => ({ ...s, [cfg.id]: "Saved" }));
      setTimeout(() => setTestStatus((s) => ({ ...s, [cfg.id]: "" })), 1500);
    }
    refresh();
  };

  const test = async (cfg: AIConfigView) => {
    setTestStatus((s) => ({ ...s, [cfg.id]: "Testing…" }));
    const res = await fetch("/api/ai-configs/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id: cfg.id,
        api_base_url: cfg.api_base_url,
        model: cfg.model,
        api_key: keyDrafts[cfg.id]?.trim() || undefined,
      }),
    });
    const j = await res.json().catch(() => ({}));
    setTestStatus((s) => ({
      ...s,
      [cfg.id]: j.ok ? `OK (${j.latency_ms}ms)` : `Failed: ${j.error ?? "unknown"}`,
    }));
  };

  const submitDraft = async () => {
    if (!draft.name || !draft.model || !draft.api_base_url || !draft.api_key) return;
    await fetch("/api/ai-configs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(draft),
    });
    setDraft(BLANK_DRAFT);
    setAdding(false);
    refresh();
  };

  const testDraft = async () => {
    if (!draft.api_base_url || !draft.model || !draft.api_key) return;
    setTestStatus((s) => ({ ...s, draft: "Testing…" }));
    const res = await fetch("/api/ai-configs/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        api_base_url: draft.api_base_url,
        model: draft.model,
        api_key: draft.api_key,
      }),
    });
    const j = await res.json().catch(() => ({}));
    setTestStatus((s) => ({
      ...s,
      draft: j.ok ? `OK (${j.latency_ms}ms)` : `Failed: ${j.error ?? "unknown"}`,
    }));
  };

  const saveCluster = async () => {
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ rule_min_cluster_size: cluster }),
    });
    refresh();
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="px-1">
        <h2 className="text-[18px] font-semibold text-[var(--ink)]">AI Setup</h2>
        <p className="text-[12px] text-[var(--ink-3)] mt-1">
          Configure primary and backup AI models for AI processing (OpenAI-compatible APIs).
        </p>
      </div>

      {initial.map((cfg, idx) => (
        <ConfigCard
          key={cfg.id}
          cfg={cfg}
          isFirst={idx === 0}
          isLast={idx === initial.length - 1}
          keyDraft={keyDrafts[cfg.id] ?? ""}
          onKeyDraft={(v) => setKeyDrafts((s) => ({ ...s, [cfg.id]: v }))}
          onToggle={() => toggleEnabled(cfg)}
          onSetPrimary={() => setPrimary(cfg)}
          onMoveUp={() => move(cfg, "up")}
          onMoveDown={() => move(cfg, "down")}
          onDelete={() => remove(cfg)}
          onSave={() => save(cfg)}
          onTest={() => test(cfg)}
          status={testStatus[cfg.id] ?? ""}
          pending={pending}
        />
      ))}

      {adding ? (
        <div className="archive-card p-4 border-2 border-dashed">
          <div className="text-[13px] font-semibold mb-3">New AI Configuration</div>
          <FieldGrid>
            <Field label="Name">
              <input
                className="tt-input w-full text-[13px] rounded-md"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </Field>
            <Field label="Model">
              <input
                className="tt-input w-full text-[13px] rounded-md"
                value={draft.model}
                onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                placeholder="e.g. gemini-2.5-flash-lite"
              />
            </Field>
          </FieldGrid>
          <Field label="API Base URL">
            <input
              className="tt-input w-full text-[13px] rounded-md"
              value={draft.api_base_url}
              onChange={(e) => setDraft({ ...draft, api_base_url: e.target.value })}
              placeholder="https://generativelanguage.googleapis.com/v1beta/openai/"
            />
          </Field>
          <Field label="API Key">
            <input
              type="password"
              className="tt-input w-full text-[13px] rounded-md"
              value={draft.api_key}
              onChange={(e) => setDraft({ ...draft, api_key: e.target.value })}
            />
          </Field>
          <Field label="Requests per minute" hint="~15 free, ~60 paid lite, ~1000 paid">
            <input
              type="number"
              min={1}
              max={10000}
              className="tt-input w-32 text-[13px] rounded-md"
              value={draft.rpm}
              onChange={(e) => setDraft({ ...draft, rpm: Number(e.target.value) || 15 })}
            />
          </Field>
          <div className="flex items-center justify-end gap-2 mt-3">
            {testStatus.draft && (
              <span
                className={`text-[12px] mr-2 ${
                  testStatus.draft.startsWith("OK")
                    ? "text-[var(--success)]"
                    : "text-[var(--danger)]"
                }`}
              >
                {testStatus.draft}
              </span>
            )}
            <button
              type="button"
              className="px-3 py-1.5 rounded-md border border-[var(--border-2)] text-[12px] text-[var(--ink-2)] hover:bg-[var(--surface)]"
              onClick={testDraft}
            >
              <Icon name="external" size={12} className="inline mr-1" /> Test
            </button>
            <button
              type="button"
              className="px-3 py-1.5 rounded-md border border-[var(--border-2)] text-[12px] text-[var(--ink-2)] hover:bg-[var(--surface)]"
              onClick={() => {
                setAdding(false);
                setDraft(BLANK_DRAFT);
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary px-3 py-1.5 rounded-md text-[12px]"
              onClick={submitDraft}
            >
              Add
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="archive-card p-3 border-2 border-dashed text-[13px] text-[var(--ink-2)] hover:text-[var(--primary)] hover:border-[var(--primary)] transition-colors"
        >
          <Icon name="plus" size={14} className="inline mr-1.5" /> Add AI Configuration
        </button>
      )}

      <div className="archive-card p-4 mt-3">
        <div className="text-[13px] font-semibold mb-2">Rule drafting</div>
        <div className="flex items-end gap-3">
          <Field label="Minimum cluster size to draft a rule">
            <input
              type="number"
              min={1}
              max={50}
              className="tt-input w-24 text-[13px] rounded-md"
              value={cluster}
              onChange={(e) => setCluster(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
            />
          </Field>
          <p className="text-[12px] text-[var(--ink-3)] flex-1 pb-2">
            transactions must agree before AI proposes a rule (1–50)
          </p>
          <button
            type="button"
            onClick={saveCluster}
            className="btn-primary px-4 py-2 rounded-md text-[12px] mb-1"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfigCard({
  cfg,
  isFirst,
  isLast,
  keyDraft,
  onKeyDraft,
  onToggle,
  onSetPrimary,
  onMoveUp,
  onMoveDown,
  onDelete,
  onSave,
  onTest,
  status,
  pending,
}: {
  cfg: AIConfigView;
  isFirst: boolean;
  isLast: boolean;
  keyDraft: string;
  onKeyDraft: (v: string) => void;
  onToggle: () => void;
  onSetPrimary: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onSave: () => void;
  onTest: () => void;
  status: string;
  pending: boolean;
}) {
  const [local, setLocal] = useState({
    name: cfg.name,
    model: cfg.model,
    api_base_url: cfg.api_base_url,
    rpm: cfg.rpm,
  });
  const handleSave = () => {
    // Push local edits onto the cfg object before letting the parent save.
    cfg.name = local.name;
    cfg.model = local.model;
    cfg.api_base_url = local.api_base_url;
    cfg.rpm = local.rpm;
    onSave();
  };
  const disabledClass = cfg.enabled ? "" : "opacity-60";

  return (
    <div className={`archive-card p-4 ${disabledClass}`}>
      <div className="flex items-center gap-3">
        <Toggle on={cfg.enabled} onClick={onToggle} />
        <div className="text-[14px] font-semibold text-[var(--ink)] truncate min-w-0 flex-1">
          {cfg.name}
        </div>
        {cfg.is_primary ? (
          <span className="tag-pill" style={{ background: "#ede9fe", color: "#6d28d9", borderColor: "#c4b5fd" }}>
            PRIMARY
          </span>
        ) : !cfg.enabled ? (
          <span className="tag-pill">DISABLED</span>
        ) : null}
        <button
          type="button"
          onClick={onMoveUp}
          disabled={isFirst}
          className="p-1.5 rounded-md border border-[var(--border-2)] text-[var(--ink-3)] disabled:opacity-30 hover:text-[var(--ink)] hover:bg-[var(--surface)]"
          aria-label="Move up"
        >
          <Icon name="chevUp" size={14} />
        </button>
        <button
          type="button"
          onClick={onMoveDown}
          disabled={isLast}
          className="p-1.5 rounded-md border border-[var(--border-2)] text-[var(--ink-3)] disabled:opacity-30 hover:text-[var(--ink)] hover:bg-[var(--surface)]"
          aria-label="Move down"
        >
          <Icon name="chevDown" size={14} />
        </button>
        {!cfg.is_primary && (
          <button
            type="button"
            onClick={onSetPrimary}
            className="text-[12px] font-medium text-[var(--primary)] hover:underline px-1"
          >
            Set Primary
          </button>
        )}
        <button
          type="button"
          onClick={onDelete}
          className="p-1.5 text-[var(--ink-3)] hover:text-[var(--danger)]"
          aria-label="Delete"
        >
          <Icon name="trash" size={14} />
        </button>
      </div>

      <div className="mt-3">
        <FieldGrid>
          <Field label="Name">
            <input
              className="tt-input w-full text-[13px] rounded-md"
              value={local.name}
              onChange={(e) => setLocal({ ...local, name: e.target.value })}
              disabled={!cfg.enabled}
            />
          </Field>
          <Field label="Model">
            <input
              className="tt-input w-full text-[13px] rounded-md"
              value={local.model}
              onChange={(e) => setLocal({ ...local, model: e.target.value })}
              disabled={!cfg.enabled}
            />
          </Field>
        </FieldGrid>
        <Field label="API Base URL">
          <input
            className="tt-input w-full text-[13px] rounded-md"
            value={local.api_base_url}
            onChange={(e) => setLocal({ ...local, api_base_url: e.target.value })}
            disabled={!cfg.enabled}
          />
        </Field>
        <Field label="API Key">
          <input
            type="password"
            className="tt-input w-full text-[13px] rounded-md"
            value={keyDraft}
            onChange={(e) => onKeyDraft(e.target.value)}
            placeholder={cfg.api_key_set ? "•••••• (leave blank to keep)" : "Enter API key"}
            disabled={!cfg.enabled}
          />
        </Field>
        <Field label="Requests per minute" hint="~15 free, ~60 paid lite, ~1000 paid">
          <input
            type="number"
            min={1}
            max={10000}
            className="tt-input w-32 text-[13px] rounded-md"
            value={local.rpm}
            onChange={(e) => setLocal({ ...local, rpm: Number(e.target.value) || 15 })}
            disabled={!cfg.enabled}
          />
        </Field>
      </div>

      <div className="flex items-center justify-end gap-2 mt-3">
        {status && (
          <span
            className={`text-[12px] mr-2 ${
              status.startsWith("OK") || status === "Saved"
                ? "text-[var(--success)]"
                : status === "Testing…"
                  ? "text-[var(--ink-3)]"
                  : "text-[var(--danger)]"
            }`}
          >
            {status}
          </span>
        )}
        <button
          type="button"
          onClick={onTest}
          disabled={pending || !cfg.enabled}
          className="px-3 py-1.5 rounded-md border border-[var(--border-2)] text-[12px] text-[var(--ink-2)] hover:bg-[var(--surface)] disabled:opacity-50"
        >
          <Icon name="external" size={12} className="inline mr-1" /> Test
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={pending || !cfg.enabled}
          className="btn-primary px-3 py-1.5 rounded-md text-[12px] disabled:opacity-50"
        >
          Save
        </button>
      </div>
    </div>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        on ? "bg-[var(--primary)]" : "bg-[var(--border-2)]"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
          on ? "translate-x-4" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

function FieldGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-1">{children}</div>;
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-2">
      <label className="text-[11px] font-medium text-[var(--ink-3)] block mb-1">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-[var(--ink-3)] mt-1">{hint}</p>}
    </div>
  );
}
