import { pool, type Queryable } from "../../db/index.js";

export async function pingDatabase(db: Queryable = pool): Promise<void> {
  await db.query("SELECT 1");
}
