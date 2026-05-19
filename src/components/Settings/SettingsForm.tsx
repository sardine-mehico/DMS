"use client";

import { useState, useTransition } from "react";
import { FALLBACK_TRIGGERS } from "@/lib/domain/constants";
import { Icon } from "../ui/Icon";
import { SettingsCard, Row, Input } from "./Card";
import { TaxonomyCard } from "./TaxonomyCard";
import { RulesCard } from "./RulesCard";

export interface SettingsView {
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_secure: boolean | null;
  smtp_user: string | null;
  smtp_password_set: boolean;
  smtp_from_email: string | null;
  smtp_from_name: string | null;
  smtp_reply_to: string | null;
  primary_provider: string | null;
  primary_model: string | null;
  primary_api_key_set: boolean;
  fallback_enabled: boolean | null;
  fallback_base_url: string | null;
  fallback_api_key_set: boolean;
  fallback_model: string | null;
  fallback_trigger_on: string[] | null;
  default_reminder_days: number[] | null;
  owner_emails: Record<string, string> | null;
  expiring_window_days: number | null;
  timezone: string | null;
  drive_inbox_folder_id: string | null;
  drive_processed_folder_id: string | null;
  scan_cron: string | null;
  doc_types: string[];
  owners: string[];
  categories: Record<string, string[]>;
}

const GEMINI_MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-3-flash",
];

export function SettingsForm({ initial }: { initial: SettingsView }) {
  const [s, setS] = useState<SettingsView>({
    ...initial,
    owner_emails: initial.owner_emails ?? {},
    fallback_trigger_on: initial.fallback_trigger_on ?? [],
    default_reminder_days: initial.default_reminder_days ?? [60, 14],
  });
  const [smtpPassword, setSmtpPassword] = useState("");
  const [primaryApiKey, setPrimaryApiKey] = useState("");
  const [fallbackApiKey, setFallbackApiKey] = useState("");
  const [testEmailTo, setTestEmailTo] = useState("");
  const [testEmailStatus, setTestEmailStatus] = useState<string | null>(null);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);

  const update = <K extends keyof SettingsView>(k: K, v: SettingsView[K]) =>
    setS((prev) => ({ ...prev, [k]: v }));

  const updateOwnerEmail = (owner: string, email: string) =>
    setS((prev) => ({
      ...prev,
      owner_emails: { ...(prev.owner_emails ?? {}), [owner]: email },
    }));

  const onSave = (
    section:
      | "smtp"
      | "primary"
      | "fallback"
      | "reminders"
      | "pipeline"
      | "taxonomy",
  ) => {
    let patch: Record<string, unknown> = {};
    switch (section) {
      case "smtp":
        patch = {
          smtp_host: s.smtp_host,
          smtp_port: s.smtp_port,
          smtp_secure: s.smtp_secure,
          smtp_user: s.smtp_user,
          smtp_from_email: s.smtp_from_email,
          smtp_from_name: s.smtp_from_name,
          smtp_reply_to: s.smtp_reply_to,
        };
        if (smtpPassword) patch.smtp_password = smtpPassword;
        break;
      case "primary":
        patch = {
          primary_provider: s.primary_provider,
          primary_model: s.primary_model,
        };
        if (primaryApiKey) patch.primary_api_key = primaryApiKey;
        break;
      case "fallback":
        patch = {
          fallback_enabled: s.fallback_enabled,
          fallback_base_url: s.fallback_base_url,
          fallback_model: s.fallback_model,
          fallback_trigger_on: s.fallback_trigger_on,
        };
        if (fallbackApiKey) patch.fallback_api_key = fallbackApiKey;
        break;
      case "reminders":
        patch = {
          default_reminder_days: s.default_reminder_days,
          owner_emails: s.owner_emails,
          expiring_window_days: s.expiring_window_days,
          timezone: s.timezone,
        };
        break;
      case "pipeline":
        patch = {
          drive_inbox_folder_id: s.drive_inbox_folder_id,
          drive_processed_folder_id: s.drive_processed_folder_id,
          scan_cron: s.scan_cron,
        };
        break;
      case "taxonomy":
        patch = {
          doc_types: s.doc_types,
          owners: s.owners,
          categories: s.categories,
        };
        break;
    }

    startTransition(async () => {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        setToast(`${section} saved`);
        if (section === "smtp") setSmtpPassword("");
        if (section === "primary") setPrimaryApiKey("");
        if (section === "fallback") setFallbackApiKey("");
      } else {
        const j = await res.json().catch(() => ({}));
        setToast(`Error: ${JSON.stringify(j.error ?? "unknown")}`);
      }
      setTimeout(() => setToast(null), 2000);
    });
  };

  const sendTest = () => {
    const to = testEmailTo || s.smtp_from_email || "";
    if (!to) {
      setTestEmailStatus("Enter an email address");
      return;
    }
    setTestEmailStatus("Sending…");
    fetch("/api/test-email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to }),
    })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        setTestEmailStatus(
          r.ok ? "Sent" : `Failed: ${j.error ?? r.statusText}`,
        );
      })
      .catch((err) => setTestEmailStatus(`Failed: ${err.message}`));
  };

  const runScan = () => {
    setScanStatus("Scanning…");
    fetch("/api/scan", { method: "POST" })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        setScanStatus(
          r.ok
            ? `Processed: ${j.processed ?? 0}, failed: ${j.failed ?? 0}`
            : `Failed: ${j.error ?? r.statusText}`,
        );
      })
      .catch((err) => setScanStatus(`Failed: ${err.message}`));
  };

  const tabs = [
    { id: "smtp", label: "SMTP / Email", icon: "mail" as const },
    { id: "primary", label: "Primary AI", icon: "brain" as const },
    { id: "fallback", label: "Fallback AI", icon: "cloud" as const },
    { id: "reminders", label: "Reminder defaults", icon: "bell" as const },
    { id: "pipeline", label: "Pipeline", icon: "cog" as const },
    { id: "taxonomy", label: "Taxonomy", icon: "archive" as const },
    { id: "rules", label: "Rules", icon: "doc" as const },
    { id: "telegram", label: "Telegram", icon: "send" as const },
  ];
  const [activeTab, setActiveTab] = useState("smtp");

  return (
    <div className="flex flex-col md:flex-row gap-8 w-full">
      <aside className="w-full md:w-64 shrink-0">
        <nav className="flex flex-col space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-3 px-4 py-3 rounded-r-lg text-[14px] font-medium transition-all ${
                activeTab === tab.id
                  ? "bg-white text-[var(--primary)] shadow-sm border-l-4 border-[var(--primary)]"
                  : "text-[var(--ink-2)] hover:bg-white/60 hover:text-[var(--ink)] border-l-4 border-transparent"
              }`}
            >
              <Icon name={tab.icon} size={16} />
              {tab.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="flex-1 min-w-0">
      {toast && (
        <div className="fixed top-4 right-4 z-50 archive-card px-4 py-2 text-[13px] bg-white shadow-lg fade-in">
          {toast}
        </div>
      )}

      {activeTab === "smtp" && (
      <SettingsCard
        icon="mail"
        eyebrow="Section 1"
        title="SMTP / Email"
        subtitle="Used for reminder emails and the test-email button below."
        footer={
          <>
            <div className="flex items-center gap-2 mr-auto">
              <Input
                type="email"
                placeholder={s.smtp_from_email ?? "you@example.com"}
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                className="!w-64"
              />
              <button
                type="button"
                onClick={sendTest}
                className="btn-ghost border border-[var(--border-2)] px-3 py-2 rounded-md text-[13px] flex items-center gap-1"
              >
                <Icon name="send" size={14} /> Send test
              </button>
              {testEmailStatus && (
                <span
                  className="text-[12px]"
                  style={{
                    color: testEmailStatus.startsWith("Failed")
                      ? "var(--danger)"
                      : "var(--success)",
                  }}
                >
                  {testEmailStatus}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSave("smtp")}
              disabled={pending}
              className="btn-primary px-4 py-2 rounded-md text-[13px]"
            >
              Save
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Row label="Host">
            <Input
              data-testid="smtp_host"
              value={s.smtp_host ?? ""}
              onChange={(e) => update("smtp_host", e.target.value || null)}
              placeholder="smtp.example.com"
            />
          </Row>
          <Row label="Port">
            <Input
              data-testid="smtp_port"
              type="number"
              value={s.smtp_port ?? ""}
              onChange={(e) =>
                update(
                  "smtp_port",
                  e.target.value === "" ? null : parseInt(e.target.value, 10),
                )
              }
            />
          </Row>
          <Row label="User">
            <Input
              data-testid="smtp_user"
              value={s.smtp_user ?? ""}
              onChange={(e) => update("smtp_user", e.target.value || null)}
            />
          </Row>
          <Row
            label="Password"
            hint={
              s.smtp_password_set
                ? "Password set. Leave blank to keep, or enter new to replace."
                : "Not set."
            }
          >
            <Input
              data-testid="smtp_password"
              type="password"
              value={smtpPassword}
              onChange={(e) => setSmtpPassword(e.target.value)}
              placeholder={s.smtp_password_set ? "••••••" : "Enter password"}
            />
          </Row>
          <Row label="From email">
            <Input
              data-testid="smtp_from_email"
              type="email"
              value={s.smtp_from_email ?? ""}
              onChange={(e) => update("smtp_from_email", e.target.value || null)}
            />
          </Row>
          <Row label="From name">
            <Input
              data-testid="smtp_from_name"
              value={s.smtp_from_name ?? ""}
              onChange={(e) => update("smtp_from_name", e.target.value || null)}
            />
          </Row>
          <Row label="Reply-to">
            <Input
              data-testid="smtp_reply_to"
              type="email"
              value={s.smtp_reply_to ?? ""}
              onChange={(e) => update("smtp_reply_to", e.target.value || null)}
            />
          </Row>
          <Row label="Secure (TLS)">
            <label className="inline-flex items-center gap-2 text-[13px]">
              <input
                data-testid="smtp_secure"
                type="checkbox"
                checked={s.smtp_secure ?? true}
                onChange={(e) => update("smtp_secure", e.target.checked)}
              />
              Use TLS
            </label>
          </Row>
        </div>
      </SettingsCard>
      )}

      {activeTab === "primary" && (
        <SettingsCard
        icon="brain"
        eyebrow="Section 2"
        title="Primary AI provider"
        subtitle="Gemini extracts structured data from each document."
        footer={
          <button
            type="button"
            onClick={() => onSave("primary")}
            disabled={pending}
            className="btn-primary px-4 py-2 rounded-md text-[13px]"
          >
            Save
          </button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Row label="Provider">
            <select
              data-testid="primary_provider"
              className="tt-input rounded-md px-3 py-2 text-[13px] w-full"
              value={s.primary_provider ?? "gemini"}
              onChange={(e) => update("primary_provider", e.target.value)}
            >
              <option value="gemini">Gemini</option>
            </select>
          </Row>
          <Row label="Model">
            <select
              data-testid="primary_model"
              className="tt-input rounded-md px-3 py-2 text-[13px] w-full"
              value={s.primary_model ?? GEMINI_MODELS[0]}
              onChange={(e) => update("primary_model", e.target.value)}
            >
              {GEMINI_MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </Row>
          <Row
            label="API key"
            hint={
              s.primary_api_key_set
                ? "Key set. Leave blank to keep, or enter new to replace."
                : "Not set. Or use GEMINI_API_KEY env var."
            }
          >
            <Input
              data-testid="primary_api_key"
              type="password"
              value={primaryApiKey}
              onChange={(e) => setPrimaryApiKey(e.target.value)}
              placeholder={s.primary_api_key_set ? "••••••" : "AIza…"}
            />
          </Row>
        </div>
      </SettingsCard>
      )}

      {activeTab === "fallback" && (
        <SettingsCard
        icon="cloud"
        eyebrow="Section 3"
        title="Fallback AI provider"
        subtitle="OpenAI-compatible endpoint used when Gemini fails or returns low confidence."
        footer={
          <button
            type="button"
            onClick={() => onSave("fallback")}
            disabled={pending}
            className="btn-primary px-4 py-2 rounded-md text-[13px]"
          >
            Save
          </button>
        }
      >
        <Row label="Enable fallback">
          <label className="inline-flex items-center gap-2 text-[13px]">
            <input
              data-testid="fallback_enabled"
              type="checkbox"
              checked={s.fallback_enabled ?? false}
              onChange={(e) => update("fallback_enabled", e.target.checked)}
            />
            On
          </label>
        </Row>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Row label="Base URL">
            <Input
              data-testid="fallback_base_url"
              value={s.fallback_base_url ?? ""}
              onChange={(e) => update("fallback_base_url", e.target.value || null)}
              placeholder="https://openrouter.ai/api/v1"
            />
          </Row>
          <Row label="Model">
            <Input
              data-testid="fallback_model"
              value={s.fallback_model ?? ""}
              onChange={(e) => update("fallback_model", e.target.value || null)}
              placeholder="anthropic/claude-3.5-sonnet"
            />
          </Row>
          <Row
            label="API key"
            hint={s.fallback_api_key_set ? "Set." : "Not set."}
          >
            <Input
              data-testid="fallback_api_key"
              type="password"
              value={fallbackApiKey}
              onChange={(e) => setFallbackApiKey(e.target.value)}
              placeholder={s.fallback_api_key_set ? "••••••" : "sk-…"}
            />
          </Row>
        </div>
        <Row label="Trigger on">
          <div className="flex flex-wrap gap-2 mt-1">
            {FALLBACK_TRIGGERS.map((t) => {
              const sel = (s.fallback_trigger_on ?? []).includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    const cur = s.fallback_trigger_on ?? [];
                    update(
                      "fallback_trigger_on",
                      sel ? cur.filter((x) => x !== t) : [...cur, t],
                    );
                  }}
                  className={`px-2.5 py-1 rounded-full text-[12px] border ${
                    sel
                      ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                      : "bg-white text-[var(--ink-2)] border-[var(--border-2)]"
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </Row>
      </SettingsCard>
      )}

      {activeTab === "reminders" && (
        <SettingsCard
        icon="bell"
        eyebrow="Section 4"
        title="Reminder defaults"
        subtitle="Default reminder schedule for new documents, and the per-owner emails that receive them."
        footer={
          <button
            type="button"
            onClick={() => onSave("reminders")}
            disabled={pending}
            className="btn-primary px-4 py-2 rounded-md text-[13px]"
          >
            Save
          </button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Row label="Default reminder days (comma-separated)">
            <Input
              data-testid="default_reminder_days"
              value={(s.default_reminder_days ?? []).join(", ")}
              onChange={(e) => {
                const arr = e.target.value
                  .split(",")
                  .map((x) => parseInt(x.trim(), 10))
                  .filter((n) => Number.isFinite(n) && n >= 0);
                update("default_reminder_days", arr);
              }}
              placeholder="60, 14"
            />
          </Row>
          <Row label="Expiring window (days)">
            <Input
              data-testid="expiring_window_days"
              type="number"
              value={s.expiring_window_days ?? ""}
              onChange={(e) =>
                update(
                  "expiring_window_days",
                  e.target.value === "" ? null : parseInt(e.target.value, 10),
                )
              }
            />
          </Row>
          <Row label="Timezone">
            <Input
              data-testid="timezone"
              value={s.timezone ?? ""}
              onChange={(e) => update("timezone", e.target.value || null)}
              placeholder="Australia/Perth"
            />
          </Row>
        </div>

        <div>
          <div className="eyebrow mb-2">Owner emails</div>
          <div className="space-y-2">
            {s.owners.map((o) => (
              <div key={o} className="grid grid-cols-1 md:grid-cols-[160px_1fr] gap-2 items-center">
                <span className="text-[13px] font-medium">{o}</span>
                <Input
                  data-testid={`owner_email_${o.toLowerCase().replace(/\s+/g, "_")}`}
                  type="email"
                  value={(s.owner_emails ?? {})[o] ?? ""}
                  onChange={(e) => updateOwnerEmail(o, e.target.value)}
                  placeholder={`${o.toLowerCase().replace(/\s+/g, ".")}@example.com`}
                />
              </div>
            ))}
            {s.owners.length === 0 && (
              <div className="text-[12px] text-[var(--ink-3)]">
                Add owners under the Taxonomy section below first.
              </div>
            )}
          </div>
        </div>
      </SettingsCard>
      )}

      {activeTab === "pipeline" && (
        <SettingsCard
        icon="cog"
        eyebrow="Section 5"
        title="Pipeline"
        subtitle="Drive folders the scan job reads from / writes to, plus the cron schedule."
        footer={
          <>
            <div className="flex items-center gap-2 mr-auto">
              <button
                type="button"
                onClick={runScan}
                className="btn-ghost border border-[var(--border-2)] px-3 py-2 rounded-md text-[13px] flex items-center gap-1"
              >
                <Icon name="refresh" size={14} /> Run scan now
              </button>
              {scanStatus && (
                <span
                  className="text-[12px]"
                  style={{
                    color: scanStatus.startsWith("Failed")
                      ? "var(--danger)"
                      : "var(--ink-2)",
                  }}
                >
                  {scanStatus}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSave("pipeline")}
              disabled={pending}
              className="btn-primary px-4 py-2 rounded-md text-[13px]"
            >
              Save
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Row label="Drive Inbox folder ID">
            <Input
              data-testid="drive_inbox_folder_id"
              value={s.drive_inbox_folder_id ?? ""}
              onChange={(e) =>
                update("drive_inbox_folder_id", e.target.value || null)
              }
            />
          </Row>
          <Row label="Drive Processed folder ID">
            <Input
              data-testid="drive_processed_folder_id"
              value={s.drive_processed_folder_id ?? ""}
              onChange={(e) =>
                update("drive_processed_folder_id", e.target.value || null)
              }
            />
          </Row>
          <Row label="Scan cron expression" hint="Default: 0 6,12,18,22 * * *">
            <Input
              data-testid="scan_cron"
              value={s.scan_cron ?? ""}
              onChange={(e) => update("scan_cron", e.target.value || null)}
            />
          </Row>
        </div>
      </SettingsCard>
      )}

      {activeTab === "taxonomy" && (
        <TaxonomyCard
        docTypes={s.doc_types}
        owners={s.owners}
        categories={s.categories}
        onChange={(t) =>
          setS((prev) => ({
            ...prev,
            doc_types: t.doc_types,
            owners: t.owners,
            categories: t.categories,
          }))
        }
        onSave={() => onSave("taxonomy")}
        pending={pending}
      />
      )}

      {activeTab === "rules" && (
        <RulesCard />
      )}

      {activeTab === "telegram" && (
        <SettingsCard
          icon="send"
          eyebrow="Section 8"
          title="Telegram Bot"
          subtitle="Telegram settings are managed via environment variables."
          footer={null}
        >
          <div className="text-[13px] text-[var(--ink-2)]">
            To use the Telegram bot, set <span className="font-mono bg-[var(--surface)] px-1 rounded">TELEGRAM_BOT_TOKEN</span> and <span className="font-mono bg-[var(--surface)] px-1 rounded">TELEGRAM_ALLOWED_USER_IDS</span> in your <span className="font-mono bg-[var(--surface)] px-1 rounded">.env</span> file, then restart the Docker container.
          </div>
        </SettingsCard>
      )}
    </div>
    </div>
  );
}
