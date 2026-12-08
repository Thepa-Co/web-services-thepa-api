import { execSync } from "node:child_process";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";

let container: StartedPostgreSqlContainer;

// Exécuté une fois avant toute la suite
export async function setup(project: TestProject) {
  // 1. Conteneur Postgres neuf, sur un port libre choisi par Docker
  container = await new PostgreSqlContainer("postgres:17")
    .withDatabase("thepa_test")
    .start();

  const databaseUrl = container.getConnectionUri();

  // 2. Migrations : on réutilise le script existant, en lui donnant l'URL du conteneur
  execSync("npx tsx src/db/migrate.ts", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });

  // 3. On transmet l'URL aux fichiers de test
  project.provide("databaseUrl", databaseUrl);
}

// Exécuté une fois à la fin, même si des tests ont échoué
export async function teardown() {
  await container?.stop();
}
