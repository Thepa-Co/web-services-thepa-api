import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/index.js";
import { HttpError } from "../errors/http-error.js";
import { validateBody } from "../middlewares/validate.js";
import { findCredentialsByEmail, findUserById } from "./users.repository.js";
import { createUserSchema } from "./users.schema.js";
import { createUser } from "./users.service.js";

const scryptAsync = promisify(scrypt) as (password: string, salt: string, keylen: number) => Promise<Buffer>;
const loginSchema = z.strictObject({ email: z.email(), password: z.string().min(1) });
const registerSchema = createUserSchema.pick({ email: true, password: true, firstName: true, lastName: true });
const sessionDuration = 7 * 24 * 60 * 60;

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function bearerToken(header: string | undefined): string {
  const match = /^Bearer ([a-f0-9]{64})$/.exec(header ?? "");
  if (!match) throw new HttpError(401, "Unauthorized", "Session invalide ou expirée");
  return match[1];
}

export const authRouter = Router();

authRouter.post("/register", validateBody(registerSchema), async (req, res) => {
  const user = await createUser({ ...req.body, role: "user", cinemaId: null });
  res.status(201).json(user);
});

authRouter.post("/login", validateBody(loginSchema), async (req, res) => {
  const credentials = await findCredentialsByEmail(req.body.email);
  const [salt, storedHash] = credentials?.passwordHash.split(":") ?? ["00000000000000000000000000000000", "0".repeat(128)];
  const expected = Buffer.from(storedHash, "hex");
  const actual = await scryptAsync(req.body.password, salt, 64);
  if (!credentials || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new HttpError(401, "Unauthorized", "E-mail ou mot de passe incorrect");
  }
  const token = randomBytes(32).toString("hex");
  await pool.query(
    "INSERT INTO user_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + $3 * interval '1 second')",
    [tokenHash(token), credentials.id, sessionDuration],
  );
  res.set("Cache-Control", "no-store").json({ token, expiresIn: sessionDuration });
});

authRouter.get("/session", async (req, res) => {
  const token = bearerToken(req.get("authorization"));
  const { rows } = await pool.query<{ user_id: number }>(
    "SELECT user_id FROM user_sessions WHERE token_hash = $1 AND expires_at > now()",
    [tokenHash(token)],
  );
  const user = rows[0] && await findUserById(rows[0].user_id);
  if (!user) throw new HttpError(401, "Unauthorized", "Session invalide ou expirée");
  res.set("Cache-Control", "no-store").json(user);
});

authRouter.post("/logout", async (req, res) => {
  const token = bearerToken(req.get("authorization"));
  await pool.query("DELETE FROM user_sessions WHERE token_hash = $1", [tokenHash(token)]);
  res.status(204).end();
});
