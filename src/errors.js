export class ApiError extends Error {
  constructor(status, type, title, detail, extra = {}) {
    super(detail ?? title);
    this.status = status;
    this.type = type;
    this.title = title;
    this.detail = detail;
    this.extra = extra;
  }
}

export const notFound = (detail) => new ApiError(404, 'not-found', 'Ressource introuvable', detail);
export const conflict = (type, detail) => new ApiError(409, type, 'Conflit', detail);
export const badRequest = (detail, errors) =>
  new ApiError(400, 'validation-error', 'Requête invalide', detail, errors ? { errors } : {});
