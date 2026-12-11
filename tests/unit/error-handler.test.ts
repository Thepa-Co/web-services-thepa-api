import express from "express";
import pg from "pg";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { HttpError } from "../../src/errors/http-error.js";
import { errorHandler, notFound } from "../../src/middlewares/error-handler.js";

// Contrat d'erreur RFC 7807 : on teste le gestionnaire seul, sur une mini-app sans base de données
function pgError(code: string): pg.DatabaseError {
  const err = new pg.DatabaseError('value "99999999999" is out of range for type integer', 0, "error");
  err.code = code;
  err.table = "users";
  return err;
}

const app = express();
app.use(express.json());
app.get("/http-error", () => {
  throw new HttpError(409, "Conflict", "Déjà pris");
});
app.post("/zod", (req) => {
  z.strictObject({ email: z.email(), age: z.number() }).parse(req.body);
});
app.post("/json", (_req, res) => {
  res.end();
});
app.get("/pg/:code", (req) => {
  throw pgError(req.params.code);
});
app.get("/boom", async () => {
  throw new Error("connexion à postgres://admin:secret@db refusée");
});
app.use(notFound);
app.use(errorHandler);

const PROBLEM_KEYS = ["type", "title", "status", "instance"];

describe("gestionnaire d'erreurs (RFC 7807)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renvoie une HttpError au format problem+json", async () => {
    const res = await request(app).get("/http-error?x=1");

    expect(res.status).toBe(409);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.body).toEqual({
      type: "about:blank",
      title: "Conflict",
      status: 409,
      detail: "Déjà pris",
      instance: "/http-error?x=1",
    });
  });

  it("renvoie 404 problem+json sur une route inconnue", async () => {
    const res = await request(app).delete("/nope");

    expect(res.status).toBe(404);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.body).toMatchObject({ title: "Not Found", status: 404, detail: "Aucune route pour DELETE /nope" });
  });

  it("liste chaque champ refusé par Zod dans errors[{ path, message }]", async () => {
    const res = await request(app).post("/zod").send({ email: "pas-un-email", age: 30, isAdmin: true });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ title: "Bad Request", status: 400, detail: "Données invalides" });
    expect(res.body.errors).toEqual([
      { path: "email", message: expect.any(String) },
      { path: "isAdmin", message: "Champ inconnu" },
    ]);
  });

  it("renvoie 400 avec un message clair sur un JSON mal formé", async () => {
    const res = await request(app).post("/json").set("Content-Type", "application/json").send('{"email":');

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.body.detail).toBe("Le corps de la requête n'est pas un JSON valide");
  });

  it("traduit une donnée hors limites Postgres en 400 sans exposer le message SQL", async () => {
    const res = await request(app).get("/pg/22003");

    expect(res.status).toBe(400);
    expect(res.body.detail).toBe("Une valeur est invalide ou hors limites");
    expect(JSON.stringify(res.body)).not.toMatch(/integer|users/);
  });

  it("traduit une violation d'unicité non gérée en 409", async () => {
    const res = await request(app).get("/pg/23505");

    expect(res.status).toBe(409);
    expect(res.body.title).toBe("Conflict");
  });

  it("renvoie un 500 sans detail, sans message interne ni stack trace", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await request(app).get("/boom");

    expect(res.status).toBe(500);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.body).toEqual({ type: "about:blank", title: "Internal Server Error", status: 500, instance: "/boom" });
    expect(res.text).not.toMatch(/secret|postgres|at .*\.ts/);
    expect(console.error).toHaveBeenCalledOnce();
  });

  it("une erreur Postgres non reconnue reste un 500 opaque", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await request(app).get("/pg/XX000");

    expect(res.status).toBe(500);
    expect(Object.keys(res.body).sort()).toEqual([...PROBLEM_KEYS].sort());
  });
});
