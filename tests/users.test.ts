import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { userSchema } from "../src/users/users.schema.js";

const alice = {
  email: "alice@test.fr",
  password: "motdepasse",
  firstName: "Alice",
  lastName: "Martin",
};

async function createUser(body: Record<string, unknown> = alice) {
  const res = await request(app).post("/api/v1/users").send(body);
  expect(res.status).toBe(201);
  return res.body as { id: number };
}

async function createCinema() {
  const res = await request(app)
    .post("/api/v1/cinemas")
    .send({ name: "Ciné Lumière", city: "Lyon", address: "1 rue du Cinéma" });
  expect(res.status).toBe(201);
  return res.body as { id: number };
}

describe("CRUD /api/v1/users", () => {
  it("crée un utilisateur : 201, en-tête Location, rôle user par défaut, sans mot de passe ni hash", async () => {
    const res = await request(app).post("/api/v1/users").send(alice);

    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/api/v1/users/${res.body.id}`);
    expect(res.body).toMatchObject({ email: alice.email, role: "user", cinemaId: null });
    expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);
  });

  it("liste puis récupère un utilisateur : 200", async () => {
    const { id } = await createUser();

    const list = await request(app).get("/api/v1/users");
    expect(list.status).toBe(200);
    expect(list.body.map((u: { id: number }) => u.id)).toEqual([id]);

    const one = await request(app).get(`/api/v1/users/${id}`);
    expect(one.status).toBe(200);
    expect(one.body.email).toBe(alice.email);
  });

  it("remplace un utilisateur avec PUT, puis le modifie partiellement avec PATCH", async () => {
    const { id } = await createUser();

    const put = await request(app)
      .put(`/api/v1/users/${id}`)
      .send({ email: "alice@test.fr", firstName: "Alice", lastName: "Durand", role: "admin", cinemaId: null });
    expect(put.status).toBe(200);
    expect(put.body).toMatchObject({ lastName: "Durand", role: "admin" });

    const patch = await request(app).patch(`/api/v1/users/${id}`).send({ firstName: "Alicia" });
    expect(patch.status).toBe(200);
    expect(patch.body).toMatchObject({ firstName: "Alicia", lastName: "Durand" });
  });

  it("supprime un utilisateur : 204, puis 404", async () => {
    const { id } = await createUser();

    expect((await request(app).delete(`/api/v1/users/${id}`)).status).toBe(204);
    expect((await request(app).get(`/api/v1/users/${id}`)).status).toBe(404);
  });

  it("refuse un email invalide avec 400 au format RFC 7807", async () => {
    const res = await request(app)
      .post("/api/v1/users")
      .send({ ...alice, email: "pas-un-email" });

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.body.errors.map((e: { path: string }) => e.path)).toEqual(["email"]);
  });

  it("nettoie les entrées : email en minuscules sans espaces, noms sans espaces autour", async () => {
    const res = await request(app)
      .post("/api/v1/users")
      .send({ ...alice, email: "  Alice@Test.FR ", firstName: " Alice ", lastName: " Martin  " });
    expect(res.status).toBe(201);

    const saved = await request(app).get(`/api/v1/users/${res.body.id}`);
    expect(saved.body).toMatchObject({ email: "alice@test.fr", firstName: "Alice", lastName: "Martin" });
  });

  it("refuse un PUT incomplet avec 400", async () => {
    const { id } = await createUser();

    const res = await request(app).put(`/api/v1/users/${id}`).send({ firstName: "Seulement le prénom" });

    expect(res.status).toBe(400);
  });

  it("refuse un identifiant invalide avec 400 sur le champ id", async () => {
    const res = await request(app).get("/api/v1/users/abc");

    expect(res.status).toBe(400);
    expect(res.body.errors.map((e: { path: string }) => e.path)).toEqual(["id"]);
  });

  it("refuse un champ inconnu avec 400 en le nommant", async () => {
    const res = await request(app)
      .post("/api/v1/users")
      .send({ ...alice, isAdmin: true });

    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([{ path: "isAdmin", message: "Champ inconnu" }]);
  });

  it("renvoie des utilisateurs conformes au schéma de réponse", async () => {
    const { id } = await createUser();

    const res = await request(app).get(`/api/v1/users/${id}`);

    expect(userSchema.safeParse(res.body).success).toBe(true);
  });

  it("répond 404 pour un utilisateur inexistant, en lecture, modification et suppression", async () => {
    expect((await request(app).get("/api/v1/users/999999")).status).toBe(404);
    expect((await request(app).patch("/api/v1/users/999999").send({ firstName: "X" })).status).toBe(404);
    expect((await request(app).delete("/api/v1/users/999999")).status).toBe(404);
  });

  it("refuse un email déjà utilisé, même avec une autre casse, avec 409", async () => {
    await createUser();

    const res = await request(app)
      .post("/api/v1/users")
      .send({ ...alice, email: "ALICE@TEST.FR" });

    expect(res.status).toBe(409);
    expect(res.body.detail).toBe("Cet email est déjà utilisé");
  });

  it("exige un cinéma existant pour un staff : 400 sans cinéma ou avec un cinéma inexistant, 201 sinon", async () => {
    const staff = { ...alice, email: "staff@test.fr", role: "staff" };

    expect((await request(app).post("/api/v1/users").send(staff)).status).toBe(400);
    expect((await request(app).post("/api/v1/users").send({ ...staff, cinemaId: 999999 })).status).toBe(400);

    const { id: cinemaId } = await createCinema();
    const ok = await request(app).post("/api/v1/users").send({ ...staff, cinemaId });
    expect(ok.status).toBe(201);
    expect(ok.body.cinemaId).toBe(cinemaId);
  });
});
