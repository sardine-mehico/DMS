import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  pg: ReturnType<typeof postgres> | undefined;
};

const pg =
  globalForDb.pg ??
  postgres(process.env.DATABASE_URL ?? "postgres://dms:changeme@localhost:5432/dms", {
    max: 5,
  });

if (process.env.NODE_ENV !== "production") globalForDb.pg = pg;

export const db = drizzle(pg, { schema });
export { pg };
