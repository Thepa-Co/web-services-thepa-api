import { afterAll } from "vitest";

process.loadEnvFile(".env.test");

afterAll(async () => {
  const { pool } = await import("../src/db/index.js");
  await pool.end();
});
