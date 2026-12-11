import { registry } from "../openapi/registry.js";
import { problemResponse } from "../openapi/problem.js";
import {
  createUserSchema,
  replaceUserSchema,
  updateUserSchema,
  userParamsSchema,
  userSchema,
} from "./users.schema.js";


const User = registry.register("User", userSchema);
const CreateUser = registry.register("CreateUser", createUserSchema);
const ReplaceUser = registry.register("ReplaceUser", replaceUserSchema);
const UpdateUser = registry.register("UpdateUser", updateUserSchema);

// Exemples affichés dans Swagger UI
const userExample = {
  id: 1,
  email: "alice@thepa.fr",
  firstName: "Alice",
  lastName: "Martin",
  role: "user",
  cinemaId: null,
  createdAt: "2026-12-11T10:00:00.000Z",
};

const createUserExample = {
  email: "alice@thepa.fr",
  password: "motdepasse",
  firstName: "Alice",
  lastName: "Martin",
};

const replaceUserExample = {
  email: "alice@thepa.fr",
  firstName: "Alice",
  lastName: "Durand",
  role: "user",
  cinemaId: null,
};

// Exemples d'erreurs, copiés des réponses réelles de l'API (error-handler.ts)
const badRequest = (instance: string, detail: string, errors?: { path: string; message: string }[]) => ({
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail,
  ...(errors && { errors }),
  instance,
});

const invalidIdExample = {
  summary: "Identifiant invalide",
  value: badRequest("/api/v1/users/abc", "Données invalides", [
    { path: "id", message: "Invalid input: expected number, received NaN" },
  ]),
};

const invalidBodyExample = (instance: string) => ({
  summary: "Champ invalide",
  value: badRequest(instance, "Données invalides", [
    { path: "email", message: "Invalid email address" },
    { path: "password", message: "Too small: expected string to have >=8 characters" },
  ]),
});

const unknownFieldExample = (instance: string) => ({
  summary: "Champ inconnu",
  value: badRequest(instance, "Données invalides", [{ path: "isAdmin", message: "Champ inconnu" }]),
});

const staffCinemaExamples = (instance: string) => ({
  staffWithoutCinema: {
    summary: "Staff sans cinéma",
    value: badRequest(instance, "cinemaId est obligatoire pour un staff et interdit pour les autres rôles"),
  },
  unknownCinema: { summary: "Cinéma inexistant", value: badRequest(instance, "Ce cinéma n'existe pas") },
});

const notFoundExamples = {
  notFound: {
    summary: "Utilisateur introuvable",
    value: {
      type: "about:blank",
      title: "Not Found",
      status: 404,
      detail: "Utilisateur 999 introuvable",
      instance: "/api/v1/users/999",
    },
  },
};

const conflictExamples = (instance: string) => ({
  emailTaken: {
    summary: "Email déjà utilisé (comparé sans tenir compte de la casse)",
    value: { type: "about:blank", title: "Conflict", status: 409, detail: "Cet email est déjà utilisé", instance },
  },
});

// Les routes
registry.registerPath({
  method: "get",
  path: "/users",
  tags: ["Users"],
  summary: "Lister les utilisateurs",
  responses: {
    200: {
      description: "Liste des utilisateurs",
      content: { "application/json": { schema: User.array(), example: [userExample] } },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/users/{id}",
  tags: ["Users"],
  summary: "Consulter un utilisateur",
  request: { params: userParamsSchema },
  responses: {
    200: {
      description: "L'utilisateur",
      content: { "application/json": { schema: User, example: userExample } },
    },
    400: problemResponse("Identifiant invalide", { invalidId: invalidIdExample }),
    404: problemResponse("Utilisateur introuvable", notFoundExamples),
  },
});

registry.registerPath({
  method: "post",
  path: "/users",
  tags: ["Users"],
  summary: "Créer un utilisateur",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: CreateUser, example: createUserExample } },
    },
  },
  responses: {
    201: {
      description: "Utilisateur créé (en-tête Location vers /api/v1/users/{id})",
      content: { "application/json": { schema: User, example: userExample } },
    },
    400: problemResponse("Données invalides ou cinéma inexistant", {
      invalidBody: invalidBodyExample("/api/v1/users"),
      unknownField: unknownFieldExample("/api/v1/users"),
      ...staffCinemaExamples("/api/v1/users"),
    }),
    409: problemResponse("Email déjà utilisé", conflictExamples("/api/v1/users")),
  },
});

registry.registerPath({
  method: "put",
  path: "/users/{id}",
  tags: ["Users"],
  summary: "Remplacer un utilisateur",
  request: {
    params: userParamsSchema,
    body: {
      required: true,
      content: { "application/json": { schema: ReplaceUser, example: replaceUserExample } },
    },
  },
  responses: {
    200: {
      description: "Utilisateur remplacé",
      content: { "application/json": { schema: User, example: { ...userExample, lastName: "Durand" } } },
    },
    400: problemResponse("Données invalides, identifiant invalide ou cinéma inexistant", {
      incompleteBody: {
        summary: "Représentation incomplète",
        value: badRequest("/api/v1/users/1", "Données invalides", [
          { path: "email", message: "Invalid input: expected string, received undefined" },
          { path: "lastName", message: "Invalid input: expected string, received undefined" },
          { path: "role", message: 'Invalid option: expected one of "user"|"staff"|"admin"' },
          { path: "cinemaId", message: "Invalid input: expected number, received undefined" },
        ]),
      },
      unknownField: unknownFieldExample("/api/v1/users/1"),
      invalidId: invalidIdExample,
      ...staffCinemaExamples("/api/v1/users/1"),
    }),
    404: problemResponse("Utilisateur introuvable", notFoundExamples),
    409: problemResponse("Email déjà utilisé", conflictExamples("/api/v1/users/1")),
  },
});

registry.registerPath({
  method: "patch",
  path: "/users/{id}",
  tags: ["Users"],
  summary: "Modifier partiellement un utilisateur",
  request: {
    params: userParamsSchema,
    body: {
      required: true,
      content: { "application/json": { schema: UpdateUser, example: { firstName: "Alicia" } } },
    },
  },
  responses: {
    200: {
      description: "Utilisateur modifié",
      content: { "application/json": { schema: User, example: { ...userExample, firstName: "Alicia" } } },
    },
    400: problemResponse("Données invalides, identifiant invalide ou cinéma inexistant", {
      invalidBody: invalidBodyExample("/api/v1/users/1"),
      unknownField: unknownFieldExample("/api/v1/users/1"),
      invalidId: invalidIdExample,
      ...staffCinemaExamples("/api/v1/users/1"),
    }),
    404: problemResponse("Utilisateur introuvable", notFoundExamples),
    409: problemResponse("Email déjà utilisé", conflictExamples("/api/v1/users/1")),
  },
});

registry.registerPath({
  method: "delete",
  path: "/users/{id}",
  tags: ["Users"],
  summary: "Supprimer un utilisateur",
  request: { params: userParamsSchema },
  responses: {
    204: { description: "Utilisateur supprimé" },
    400: problemResponse("Identifiant invalide", { invalidId: invalidIdExample }),
    404: problemResponse("Utilisateur introuvable", notFoundExamples),
  },
});