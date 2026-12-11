# web-services-thepa-api

API Express + TypeScript, base PostgreSQL hébergée sur Neon.

## Lancer l'API

1. Copier `.env.example` en `.env` et y mettre la `DATABASE_URL` Neon (Dashboard Neon > Connect).
2. Lancer :

```bash
docker compose up --build
```

L'API répond sur http://localhost:3000/health. Sans Docker : `npm install` puis `npm run dev`.

Les ressources sont servies sous `/api/v1` (ex. `/api/v1/users`).

## Migrations

Les fichiers SQL vont dans `db/migrations/NNN_nom.sql` (ex. `001_create_users.sql`) et sont appliqués une seule fois, dans l'ordre.

```bash
npm run db:migrate                                   # en local
docker compose run --rm api npm run db:migrate:prod  # avec Docker
```

La base Neon est partagée : on ne modifie jamais une migration déjà appliquée, on en ajoute une nouvelle.

## Organisation du code

- `src/<ressource>/` : `*.route.ts` (HTTP), `*.service.ts` (règles métier), `*.repository.ts` (SQL), `*.schema.ts` (validation Zod)
- `src/db/` : pool `pg`, `withTransaction`, script de migration
- `src/errors/` + `src/middlewares/error-handler.ts` : erreurs au format RFC 7807 (`application/problem+json`)

Requêtes SQL : toujours paramétrées (`$1`, `$2`…), jamais de valeur insérée dans la chaîne.

## Utilisateurs

Les routes utilisateurs sont disponibles sous `/api/v1/users` et `/v1/users`.

L'authentification est disponible sous `/api/v1/auth` : `POST /register` accepte
`email`, `password` (8 caractères minimum), `firstName` et `lastName` ; `POST /login`
accepte `email` et `password` et renvoie un jeton de session valable sept jours.
`GET /session` et `POST /logout` utilisent ce jeton dans l'en-tête
`Authorization: Bearer <jeton>`. Appliquer les migrations avant utilisation.
Ces nouvelles sessions ne protègent pas les routes CRUD existantes : l'API ne
doit pas être exposée en production sans contrôle d'accès supplémentaire.

## Films

`GET /api/v1/movies`, `GET /api/v1/movies/:id`, `POST /api/v1/movies`,
`PATCH /api/v1/movies/:id` et `DELETE /api/v1/movies/:id`.
Les routes `/v1/movies` restent disponibles pour compatibilité.
Les identifiants sont des chaînes générées par l'API. La création attend un JSON avec
`title`, `duration` (entier positif en minutes), `genre`, `releaseDate` (date `YYYY-MM-DD`) et `synopsis`.
Le PATCH accepte ces mêmes champs facultatifs. La création répond 201, la suppression 204
et un film inexistant 404.

Les paramètres de liste `city`, `genre`, `date`, `sort`, `page` et `limit` présents dans
Postman ne sont pas encore pris en charge : toute requête avec paramètres est rejetée en 400.
