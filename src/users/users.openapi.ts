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
    400: problemResponse("Identifiant invalide"),
    404: problemResponse("Utilisateur introuvable"),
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
    400: problemResponse("Données invalides ou cinéma inexistant"),
    409: problemResponse("Email déjà utilisé"),
  },
});

registry.registerPath({
  method: "put",
  path: "/users/{id}",
  tags: ["Users"],
  summary: "Remplacer un utilisateur",
  request: {
    params: userParamsSchema,
    body: { required: true, content: { "application/json": { schema: ReplaceUser } } },
  },
  responses: {
    200: { description: "Utilisateur remplacé", content: { "application/json": { schema: User } } },
    400: problemResponse("Données invalides"),
    404: problemResponse("Utilisateur introuvable"),
    409: problemResponse("Email déjà utilisé"),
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
    200: { description: "Utilisateur modifié", content: { "application/json": { schema: User } } },
    400: problemResponse("Données invalides"),
    404: problemResponse("Utilisateur introuvable"),
    409: problemResponse("Email déjà utilisé"),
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
    404: problemResponse("Utilisateur introuvable"),
  },
});