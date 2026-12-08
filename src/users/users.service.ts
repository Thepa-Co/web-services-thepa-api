import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import pg from "pg";
import { HttpError } from "../errors/http-error.js";
import {
  deleteUserById,
  findAllUsers,
  findUserById,
  insertUser,
  updateUserById,
  type User,
} from "./users.repository.js";
import type { CreateUserInput, UpdateUserInput } from "./users.schema.js";

const scryptAsync = promisify(scrypt) as (password: string, salt: string, keylen: number) => Promise<Buffer>;

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = await scryptAsync(password, salt, 64);
  return `${salt}:${hash.toString("hex")}`;
}

function toHttpError(err: unknown): never {
  if (err instanceof pg.DatabaseError) {
    if (err.code === "23505") {
      throw new HttpError(409, "Conflict", "Cet email est déjà utilisé");
    }
    if (err.constraint === "users_staff_cinema_check") {
      throw new HttpError(400, "Bad Request", "cinemaId est obligatoire pour un staff et interdit pour les autres rôles");
    }
    if (err.constraint === "users_cinema_id_fkey") {
      throw new HttpError(400, "Bad Request", "Ce cinéma n'existe pas");
    }
  }
  throw err;
}

function notFound(id: number): HttpError {
  return new HttpError(404, "Not Found", `Utilisateur ${id} introuvable`);
}

export function listUsers(): Promise<User[]> {
  return findAllUsers();
}

export async function getUser(id: number): Promise<User> {
  const user = await findUserById(id);
  if (!user) throw notFound(id);
  return user;
}

export async function createUser(input: CreateUserInput): Promise<User> {
  const { password, ...fields } = input;
  try {
    return await insertUser({ ...fields, passwordHash: await hashPassword(password) });
  } catch (err) {
    toHttpError(err);
  }
}

export async function updateUser(id: number, input: UpdateUserInput): Promise<User> {
  const { password, ...fields } = input;
  const passwordHash = password === undefined ? undefined : await hashPassword(password);
  let user: User | null;
  try {
    user = await updateUserById(id, { ...fields, passwordHash });
  } catch (err) {
    toHttpError(err);
  }
  if (!user) throw notFound(id);
  return user;
}

export async function deleteUser(id: number): Promise<void> {
  if (!(await deleteUserById(id))) throw notFound(id);
}
