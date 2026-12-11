import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

const movie = {
  title: "Le voyage",
  duration: 120,
  genre: "Drame",
  releaseDate: "2024-02-29",
  synopsis: "Une histoire de voyage.",
};

async function createMovie(body = movie) {
  const res = await request(app).post("/api/v1/movies").send(body);
  expect(res.status).toBe(201);
  return res.body as typeof movie & { id: string; createdAt: string };
}

describe("CRUD /api/v1/movies", () => {
  it("crée un film avec ses champs normalisés, son identifiant et son en-tête Location", async () => {
    const res = await request(app).post("/api/v1/movies").send({
      ...movie,
      title: `  ${movie.title}  `,
      genre: ` ${movie.genre} `,
      synopsis: ` ${movie.synopsis} `,
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ...movie, id: expect.any(String), createdAt: expect.any(String) });
    expect(res.body.id).not.toBe("");
    expect(res.body.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(res.headers.location).toBe(`/api/v1/movies/${res.body.id}`);
  });

  it("liste les films et retrouve une ressource par son identifiant", async () => {
    const empty = await request(app).get("/api/v1/movies");
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual([]);

    const first = await createMovie();
    const second = await createMovie({ ...movie, title: "Un autre film" });
    expect(second.id).not.toBe(first.id);

    const list = await request(app).get("/api/v1/movies");
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(2);
    expect(list.body).toEqual(expect.arrayContaining([first, second]));

    const detail = await request(app).get(`/api/v1/movies/${first.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body).toEqual(first);
  });

  it("modifie les champs demandés et conserve les autres après lecture", async () => {
    const original = await createMovie();
    const changes = { title: "Le retour", duration: 135, releaseDate: "2025-01-15" };

    const patch = await request(app).patch(`/api/v1/movies/${original.id}`).send(changes);
    expect(patch.status).toBe(200);
    expect(patch.body).toEqual({ ...original, ...changes });

    const remainingChanges = { genre: "Aventure", synopsis: "Le voyage continue." };
    const secondPatch = await request(app).patch(`/api/v1/movies/${original.id}`).send(remainingChanges);
    expect(secondPatch.status).toBe(200);
    expect(secondPatch.body).toEqual({ ...original, ...changes, ...remainingChanges });

    const detail = await request(app).get(`/api/v1/movies/${original.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body).toEqual(secondPatch.body);
  });

  it("accepte un PATCH vide sans modifier le film", async () => {
    const original = await createMovie();
    const res = await request(app).patch(`/api/v1/movies/${original.id}`).send({});

    expect(res.status).toBe(200);
    expect(res.body).toEqual(original);
  });

  it("supprime le film : 204 sans corps, puis 404 et liste vide", async () => {
    const { id } = await createMovie();
    const res = await request(app).delete(`/api/v1/movies/${id}`);

    expect(res.status).toBe(204);
    expect(res.text).toBe("");
    expect((await request(app).get(`/api/v1/movies/${id}`)).status).toBe(404);
    const list = await request(app).get("/api/v1/movies");
    expect(list.status).toBe(200);
    expect(list.body).toEqual([]);
    expect((await request(app).delete(`/api/v1/movies/${id}`)).status).toBe(404);
  });

  it.each(["get", "patch", "delete"] as const)(
    "répond 404 au format RFC 7807 pour %s sur un film inexistant",
    async (method) => {
      const req = request(app)[method]("/api/v1/movies/inconnu");
      const res = method === "patch" ? await req.send({ title: "Nouveau titre" }) : await req;

      expect(res.status).toBe(404);
      expect(res.headers["content-type"]).toContain("application/problem+json");
      expect(res.body).toMatchObject({ status: 404, detail: "Film inconnu introuvable" });
    },
  );

  it("refuse une création incomplète et indique les champs manquants", async () => {
    const res = await request(app).post("/api/v1/movies").send({ title: movie.title });

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.body.errors.map((error: { path: string }) => error.path)).toEqual([
      "duration",
      "genre",
      "releaseDate",
      "synopsis",
    ]);
  });

  it.each([
    ["un titre vide", { title: "  " }, "title"],
    ["une durée nulle", { duration: 0 }, "duration"],
    ["une durée fractionnaire", { duration: 1.5 }, "duration"],
    ["une durée trop grande pour PostgreSQL", { duration: 2147483648 }, "duration"],
    ["un genre vide", { genre: " " }, "genre"],
    ["une date inexistante", { releaseDate: "2023-02-29" }, "releaseDate"],
    ["une année nulle", { releaseDate: "0000-01-01" }, "releaseDate"],
    ["un synopsis vide", { synopsis: " " }, "synopsis"],
    ["un champ inconnu", { rating: 5 }, "rating"],
  ])("refuse à la création %s", async (_description, changes, field) => {
    const res = await request(app).post("/api/v1/movies").send({ ...movie, ...changes });

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.body.errors.map((error: { path: string }) => error.path)).toContain(field);
  });

  it.each([
    ["une durée invalide", { title: "Modification refusée", duration: -1 }, "duration"],
    ["un champ inconnu", { title: "Modification refusée", rating: 5 }, "rating"],
  ])("refuse un PATCH avec %s sans modifier le film", async (_description, changes, field) => {
    const original = await createMovie();
    const res = await request(app).patch(`/api/v1/movies/${original.id}`).send(changes);

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.body.errors.map((error: { path: string }) => error.path)).toContain(field);
    const detail = await request(app).get(`/api/v1/movies/${original.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body).toEqual(original);
  });

  it("refuse les paramètres de liste non pris en charge", async () => {
    const res = await request(app).get("/api/v1/movies?genre=Drame");

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.body.errors.map((error: { path: string }) => error.path)).toContain("genre");
  });
});

describe("Compatibilité /v1/movies", () => {
  it("partage les films et les opérations CRUD avec /api/v1/movies", async () => {
    const created = await request(app).post("/v1/movies").send(movie);
    expect(created.status).toBe(201);
    expect(created.headers.location).toBe(`/v1/movies/${created.body.id}`);
    const id = created.body.id;

    const list = await request(app).get("/v1/movies");
    expect(list.status).toBe(200);
    expect(list.body).toEqual([created.body]);
    expect((await request(app).get(`/api/v1/movies/${id}`)).body).toEqual(created.body);

    const patch = await request(app).patch(`/v1/movies/${id}`).send({ title: "Film modifié" });
    expect(patch.status).toBe(200);
    expect(patch.body).toEqual({ ...created.body, title: "Film modifié" });
    const detail = await request(app).get(`/api/v1/movies/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.body).toEqual(patch.body);

    expect((await request(app).delete(`/v1/movies/${id}`)).status).toBe(204);
    expect((await request(app).get(`/api/v1/movies/${id}`)).status).toBe(404);
  });
});
