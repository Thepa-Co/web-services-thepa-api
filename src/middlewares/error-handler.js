import { ApiError } from '../errors.js';

const TYPE_BASE = 'https://api.thepa.local/errors/';
const PG_UNIQUE_VIOLATION = '23505';

function sendProblem(req, res, { status, type, title, detail, extra }) {
  res
    .status(status)
    .type('application/problem+json')
    .json({ type: TYPE_BASE + type, title, status, detail, instance: req.originalUrl, ...extra });
}

export function notFoundHandler(req, res) {
  sendProblem(req, res, {
    status: 404,
    type: 'route-not-found',
    title: 'Ressource introuvable',
    detail: `Aucune route pour ${req.method} ${req.originalUrl}`,
  });
}

// Express 5 transmet ici les erreurs des handlers async : pas de try/catch dans les routes.
// Les 4 paramètres sont obligatoires pour qu'Express le reconnaisse comme gestionnaire d'erreurs.
export function errorHandler(err, req, res, _next) {
  if (err instanceof ApiError) {
    return sendProblem(req, res, err);
  }

  if (err.type === 'entity.parse.failed') {
    return sendProblem(req, res, {
      status: 400,
      type: 'malformed-json',
      title: 'Requête invalide',
      detail: 'Le corps de la requête n\'est pas un JSON valide',
    });
  }

  if (err.code === PG_UNIQUE_VIOLATION) {
    return sendProblem(req, res, {
      status: 409,
      type: 'duplicate-resource',
      title: 'Ressource déjà existante',
      detail: 'Une ressource avec ces valeurs existe déjà',
    });
  }

  // Le détail reste dans les logs serveur, jamais dans la réponse.
  console.error(err);
  return sendProblem(req, res, {
    status: 500,
    type: 'internal-error',
    title: 'Erreur interne',
    detail: 'Une erreur inattendue est survenue',
  });
}
