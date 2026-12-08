import pg from "pg";
import { env } from "../env.js";

// bigint (identifiants, count) en number plutôt qu'en string : sûr jusqu'à 2^53
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export const pool = new pg.Pool({ connectionString: env.DATABASE_URL });

// Neon coupe les connexions inactives : sans ce listener, le process plante.
pool.on("error", (err) => {
  console.error("Erreur sur une connexion inactive du pool", err);
});

// Le pool ou un client de transaction : les repositories acceptent les deux.
export type Queryable = pg.Pool | pg.PoolClient;
