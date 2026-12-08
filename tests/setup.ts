import { afterAll, beforeEach, inject } from "vitest";

// Déclare le type de la valeur transmise par global-setup.ts
declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

// Doit se faire AVANT tout import de src/ (env.ts valide DATABASE_URL au chargement)
process.env.DATABASE_URL = inject("databaseUrl");

beforeEach(async () => {
  const { resetDb } = await import("./helpers/db.js");
  await resetDb();
});

afterAll(async () => {
  const { pool } = await import("../src/db/index.js");
  await pool.end();
});
