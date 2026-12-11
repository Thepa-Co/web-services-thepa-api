import { pool, type Queryable } from "../db/index.js";

export type User = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: "user" | "staff" | "admin";
  cinemaId: number | null;
  createdAt: Date;
};

export type UserWrite = {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  role: User["role"];
  cinemaId: number | null;
};

// Les requêtes utilisateurs ordinaires n'exposent jamais le mot de passe.
const USER_COLUMNS = "id, email, first_name, last_name, role, cinema_id, created_at";

const WRITE_COLUMNS: Record<keyof UserWrite, string> = {
  email: "email",
  passwordHash: "password_hash",
  firstName: "first_name",
  lastName: "last_name",
  role: "role",
  cinemaId: "cinema_id",
};

type UserRow = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  role: User["role"];
  cinema_id: number | null;
  created_at: Date;
};

function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    role: row.role,
    cinemaId: row.cinema_id,
    createdAt: row.created_at,
  };
}

export async function findAllUsers(db: Queryable = pool): Promise<User[]> {
  const { rows } = await db.query<UserRow>(`SELECT ${USER_COLUMNS} FROM users ORDER BY id`);
  return rows.map(toUser);
}

export async function findUserById(id: number, db: Queryable = pool): Promise<User | null> {
  const { rows } = await db.query<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] ? toUser(rows[0]) : null;
}

export async function findCredentialsByEmail(email: string): Promise<{ id: number; passwordHash: string } | null> {
  const { rows } = await pool.query<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE lower(email) = lower($1)",
    [email],
  );
  return rows[0] ? { id: rows[0].id, passwordHash: rows[0].password_hash } : null;
}

export async function insertUser(user: UserWrite, db: Queryable = pool): Promise<User> {
  const { rows } = await db.query<UserRow>(
    `INSERT INTO users (email, password_hash, first_name, last_name, role, cinema_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${USER_COLUMNS}`,
    [user.email, user.passwordHash, user.firstName, user.lastName, user.role, user.cinemaId],
  );
  return toUser(rows[0]);
}

export async function updateUserById(
  id: number,
  fields: Partial<UserWrite>,
  db: Queryable = pool,
): Promise<User | null> {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return findUserById(id, db);

  // Les noms de colonnes viennent de WRITE_COLUMNS, jamais de la requête : seules les valeurs sont paramétrées
  const sets = entries.map(([key], i) => `${WRITE_COLUMNS[key as keyof UserWrite]} = $${i + 2}`);
  const { rows } = await db.query<UserRow>(
    `UPDATE users SET ${sets.join(", ")} WHERE id = $1 RETURNING ${USER_COLUMNS}`,
    [id, ...entries.map(([, value]) => value)],
  );
  return rows[0] ? toUser(rows[0]) : null;
}

export async function deleteUserById(id: number, db: Queryable = pool): Promise<boolean> {
  const { rowCount } = await db.query("DELETE FROM users WHERE id = $1", [id]);
  return rowCount === 1;
}
