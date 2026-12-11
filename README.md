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

## Contrat d'erreur (RFC 7807)

Toute erreur passe par `errorHandler` et répond en `application/problem+json` :

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "Données invalides",
  "instance": "/api/v1/users",
  "errors": [{ "path": "email", "message": "Invalid email address" }]
}
```

- `errors` n'apparaît que sur un 400 de validation (Zod), un élément par champ refusé. `path` est le chemin du champ (`seats.0.seatId` pour un champ imbriqué). Un champ non autorisé donne `"message": "Champ inconnu"`.
- `detail` est absent sur un 500 : ni message interne, ni stack trace (l'erreur est seulement loguée côté serveur).

| Statut | Quand |
| --- | --- |
| 400 | Corps ou paramètre invalide, JSON mal formé, valeur refusée par Postgres |
| 404 | Ressource ou route inconnue |
| 409 | Conflit métier (doublon, ressource encore référencée…) |
| 500 | Erreur non prévue |

Dans un service, une erreur métier se lève avec `throw new HttpError(status, title, detail)` ; ne jamais répondre directement avec `res.status(4xx).json(...)`.

## Utilisateurs

Les routes utilisateurs sont disponibles sous `/api/v1/users` et `/v1/users`.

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
