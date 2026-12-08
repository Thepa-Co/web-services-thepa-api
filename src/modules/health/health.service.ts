import { HttpError } from "../../errors/http-error.js";
import { pingDatabase } from "./health.repository.js";

export async function getHealth() {
  try {
    await pingDatabase();
  } catch (err) {
    console.error(err);
    throw new HttpError(503, "Service Unavailable", "Base de données injoignable");
  }
  return { status: "ok", db: "ok" };
}
