import { asc, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "../db/client";
import { aiConfigs, type AIConfig } from "../db/schema";
import { decrypt, encrypt } from "../crypto";
import type { AIConfigPatch } from "../validation";

export type DecryptedAIConfig = Omit<AIConfig, "api_key_encrypted"> & {
  api_key: string | null;
  api_key_set: boolean;
};

function safeDecrypt(v: string | null): string | null {
  if (!v) return null;
  try {
    return decrypt(v);
  } catch {
    return null;
  }
}

function toDecrypted(row: AIConfig): DecryptedAIConfig {
  return {
    ...row,
    api_key: safeDecrypt(row.api_key_encrypted),
    api_key_set: Boolean(row.api_key_encrypted),
  };
}

// Ordered by primary first, then by sort_order ascending — this is the
// exact chain the extractor will walk.
export async function listConfigs(): Promise<DecryptedAIConfig[]> {
  const rows = await db
    .select()
    .from(aiConfigs)
    .orderBy(desc(aiConfigs.is_primary), asc(aiConfigs.sort_order), asc(aiConfigs.id));
  return rows.map(toDecrypted);
}

export async function listEnabledChain(): Promise<DecryptedAIConfig[]> {
  const all = await listConfigs();
  return all.filter((c) => c.enabled && c.api_key);
}

export async function upsertConfig(patch: AIConfigPatch): Promise<DecryptedAIConfig> {
  const now = new Date();
  if (patch.id) {
    const upd: Partial<typeof aiConfigs.$inferInsert> = {
      name: patch.name,
      model: patch.model,
      api_base_url: patch.api_base_url,
      rpm: patch.rpm ?? 15,
      enabled: patch.enabled ?? true,
      updated_at: now,
    };
    if (patch.api_key !== undefined) {
      upd.api_key_encrypted = patch.api_key ? encrypt(patch.api_key) : null;
    }
    await db.update(aiConfigs).set(upd).where(eq(aiConfigs.id, patch.id));
    const row = (await db.select().from(aiConfigs).where(eq(aiConfigs.id, patch.id)))[0];
    return toDecrypted(row);
  }

  const maxOrder = await db
    .select({ m: sql<number>`COALESCE(MAX(${aiConfigs.sort_order}), -1)::int` })
    .from(aiConfigs);
  const nextOrder = (maxOrder[0]?.m ?? -1) + 1;

  // First config becomes primary automatically.
  const existingCount = await db.select({ n: sql<number>`count(*)::int` }).from(aiConfigs);
  const isFirst = (existingCount[0]?.n ?? 0) === 0;

  const inserted = await db
    .insert(aiConfigs)
    .values({
      name: patch.name,
      model: patch.model,
      api_base_url: patch.api_base_url,
      api_key_encrypted: patch.api_key ? encrypt(patch.api_key) : null,
      rpm: patch.rpm ?? 15,
      enabled: patch.enabled ?? true,
      is_primary: isFirst,
      sort_order: nextOrder,
      created_at: now,
      updated_at: now,
    })
    .returning();
  return toDecrypted(inserted[0]);
}

export async function deleteConfig(id: number): Promise<void> {
  const row = (await db.select().from(aiConfigs).where(eq(aiConfigs.id, id)))[0];
  if (!row) return;
  await db.delete(aiConfigs).where(eq(aiConfigs.id, id));
  if (row.is_primary) {
    // Promote the next available config to primary so the chain stays alive.
    const next = await db
      .select()
      .from(aiConfigs)
      .where(eq(aiConfigs.enabled, true))
      .orderBy(asc(aiConfigs.sort_order), asc(aiConfigs.id))
      .limit(1);
    if (next[0]) {
      await db
        .update(aiConfigs)
        .set({ is_primary: true, updated_at: new Date() })
        .where(eq(aiConfigs.id, next[0].id));
    }
  }
}

export async function setPrimary(id: number): Promise<void> {
  // Unique partial index on is_primary=true requires us to clear first.
  await db.transaction(async (tx) => {
    await tx
      .update(aiConfigs)
      .set({ is_primary: false, updated_at: new Date() })
      .where(ne(aiConfigs.id, id));
    await tx
      .update(aiConfigs)
      .set({ is_primary: true, enabled: true, updated_at: new Date() })
      .where(eq(aiConfigs.id, id));
  });
}

export async function moveConfig(id: number, direction: "up" | "down"): Promise<void> {
  const rows = await db
    .select()
    .from(aiConfigs)
    .orderBy(asc(aiConfigs.sort_order), asc(aiConfigs.id));
  const idx = rows.findIndex((r) => r.id === id);
  if (idx < 0) return;
  const swapWith = direction === "up" ? idx - 1 : idx + 1;
  if (swapWith < 0 || swapWith >= rows.length) return;
  const a = rows[idx];
  const b = rows[swapWith];
  await db.transaction(async (tx) => {
    await tx.update(aiConfigs).set({ sort_order: b.sort_order }).where(eq(aiConfigs.id, a.id));
    await tx.update(aiConfigs).set({ sort_order: a.sort_order }).where(eq(aiConfigs.id, b.id));
  });
}

export async function setEnabled(id: number, enabled: boolean): Promise<void> {
  await db
    .update(aiConfigs)
    .set({ enabled, updated_at: new Date() })
    .where(eq(aiConfigs.id, id));
}
