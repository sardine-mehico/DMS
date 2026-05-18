import "dotenv/config";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://dms:changeme@localhost:5432/dms";

const sql = postgres(DATABASE_URL, { max: 1 });

migrate(drizzle(sql), { migrationsFolder: "./drizzle" })
  .then(() => {
    console.log("Migrations complete");
    return sql.end();
  })
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });
