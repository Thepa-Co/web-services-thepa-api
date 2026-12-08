import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "./index.js";
import { withTransaction } from "./transaction.js";

// Fichiers db/migrations/NNN_nom.sql, appliqués dans l'ordre, une seule fois chacun.
const MIGRATIONS_DIR = path.resolve("db/migrations");

try {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const files = (await readdir(MIGRATIONS_DIR))
    .filter((file) => /^\d{3}_.+\.sql$/.test(file))
    .sort();

  let applied = 0;
  for (const file of files) {
    const sql = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    const ran = await withTransaction(async (client) => {
      // Verrou : deux membres qui migrent en même temps la base Neon partagée
      await client.query("SELECT pg_advisory_xact_lock(hashtext('schema_migrations'))");
      const { rowCount } = await client.query("SELECT 1 FROM schema_migrations WHERE name = $1", [file]);
      if (rowCount) return false;
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
      return true;
    });
    if (ran) {
      console.log(`✔ ${file}`);
      applied++;
    }
  }

  console.log(applied ? `${applied} migration(s) appliquée(s)` : "Base déjà à jour");
} finally {
  await pool.end();
}
