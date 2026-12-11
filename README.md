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

## Tests

Les tests (Vitest + Supertest) tournent sur une base PostgreSQL jetable lancée par
[Testcontainers](https://testcontainers.com/) : ils ne touchent jamais à la base Neon.

### Prérequis

- **Node 24** ou plus (voir `.nvmrc`). Avec une version plus ancienne, `npm ci` refuse l'installation (`engine-strict` dans `.npmrc`).
- **Docker démarré** (Docker Desktop sous Windows et macOS). Testcontainers télécharge l'image `postgres:17` au premier lancement, ce qui prend un peu plus de temps.
- Pas besoin de fichier `.env` : l'URL de la base de test est fournie par le conteneur.

### Commandes

```bash
npm ci                  # installe les dépendances exactes du package-lock.json
npm test                # lance toute la suite une fois
npm run test:watch      # relance les tests à chaque modification
npm run test:coverage   # suite complète + rapport de couverture (dossier coverage/)
```

`npm test` démarre un conteneur Postgres, applique les migrations de `db/migrations`, puis vide les tables
avant chaque test (`resetDb()` dans `tests/helpers/db.ts`). Le conteneur est arrêté à la fin, même en cas d'échec.

- `tests/*.test.ts` : tests d'intégration des routes HTTP, sur la vraie base
- `tests/unit/` : tests unitaires (schémas Zod, services avec repository simulé)

### Problèmes connus

- `Error: Could not find a working container runtime strategy` : Docker n'est pas lancé. Démarrer Docker Desktop, attendre qu'il soit prêt (`docker info` répond), puis relancer `npm test`.
- `npm warn install-scripts … esbuild, protobufjs, ssh2` pendant `npm ci` : simple avertissement de npm 11, les tests passent sans approuver ces scripts.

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

## Tests

Prérequis : **Docker Desktop lancé**. Les tests créent une base PostgreSQL temporaire avec Testcontainers ; aucune base locale ni `.env` n'est nécessaire.

```bash
npm test               # lance tous les tests une fois (vitest run)
npm run test:watch     # relance les tests à chaque modification
npm run test:coverage  # tests + rapport de couverture (dossier coverage/)
```

Au lancement :
1. un conteneur `postgres:17` est démarré avec une base `thepa_test` ;
2. toutes les migrations de `db/migrations/` y sont appliquées ;
3. les tables sont vidées avant chaque test (`resetDb()`), puis le conteneur est supprimé à la fin.

Les tests utilisent Vitest et Supertest ; ils sont dans `tests/` (`tests/unit/` pour les tests unitaires).

## Documentation de l'API (OpenAPI)

Le contrat OpenAPI est **généré à partir des schémas Zod** avec `@asteasolutions/zod-to-openapi`.

- Swagger UI : http://localhost:3000/docs
- Contrat brut : http://localhost:3000/docs/openapi.json

Pour documenter un module, crée un fichier `src/<module>/<module>.openapi.ts` (voir `src/users/users.openapi.ts`), puis importe-le en haut de `src/openapi/document.ts`. Les erreurs utilisent le schéma commun `Problem` (`src/openapi/problem.ts`).