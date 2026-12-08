import { pool, type Queryable } from "../../src/db/index.js";

// Vide toutes les tables (sauf l'historique des migrations) avant chaque test.
export async function resetDb(db: Queryable = pool): Promise<void> {
  // Garde-fou : ne jamais vider la base Neon partagée par erreur
  if (!process.env.DATABASE_URL?.includes("test")) {
    throw new Error("resetDb() refusé : DATABASE_URL ne pointe pas vers une base de test");
  }

  const { rows } = await db.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables
     WHERE schemaname = 'public' AND tablename <> 'schema_migrations'`
  );
  if (rows.length === 0) return;

  const tables = rows.map((r) => `"${r.tablename}"`).join(", ");
  await db.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}
