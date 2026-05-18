import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";

export async function markExpired() {
  await db.execute(sql`
    UPDATE documents
    SET expired_at = NOW(), edited_at = NOW()
    WHERE expiry_date < CURRENT_DATE AND expired_at IS NULL
  `);
}
