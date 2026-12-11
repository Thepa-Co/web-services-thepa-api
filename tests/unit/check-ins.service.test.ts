import pg from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../../src/errors/http-error.js";

// Tests unitaires du service : repository et transaction remplacés par des doubles, aucune requête SQL
const client = { name: "client de transaction" };

vi.mock("../../src/db/transaction.js", () => ({
  withTransaction: vi.fn((fn: (c: unknown) => unknown) => fn(client)),
}));

vi.mock("../../src/check-ins/check-ins.repository.js", () => ({
  findCheckIns: vi.fn(),
  findCheckInById: vi.fn(),
  lockBookingByTicketCode: vi.fn(),
  insertCheckIn: vi.fn(),
  setBookingStatus: vi.fn(),
  deleteCheckInById: vi.fn(),
}));

const repo = await import("../../src/check-ins/check-ins.repository.js");
const { createCheckIn, deleteCheckIn, getCheckIn, listCheckIns } = await import(
  "../../src/check-ins/check-ins.service.js"
);

const input = { ticketCode: "billet-abc", staffId: 3 };
const booking = (status: string) => ({ id: 7, status });
const checkIn = { id: 1, bookingId: 7, staffId: 3, scannedAt: new Date("2026-12-10T19:45:00Z") };

function dbError(code: string, constraint?: string): pg.DatabaseError {
  const err = new pg.DatabaseError("erreur PostgreSQL", 0, "error");
  err.code = code;
  err.constraint = constraint;
  return err;
}

async function httpErrorOf(promise: Promise<unknown>): Promise<HttpError> {
  const err = await promise.then(
    () => expect.fail("une HttpError était attendue"),
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(HttpError);
  return err as HttpError;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createCheckIn", () => {
  it("crée le check-in et passe la réservation confirmed → used dans la transaction", async () => {
    vi.mocked(repo.lockBookingByTicketCode).mockResolvedValue(booking("confirmed"));
    vi.mocked(repo.insertCheckIn).mockResolvedValue(checkIn);

    await expect(createCheckIn(input)).resolves.toEqual(checkIn);

    expect(repo.lockBookingByTicketCode).toHaveBeenCalledWith("billet-abc", client);
    expect(repo.insertCheckIn).toHaveBeenCalledWith(7, 3, client);
    expect(repo.setBookingStatus).toHaveBeenCalledWith(7, "used", client);
  });

  it("404 si aucun billet ne correspond au code, sans rien insérer", async () => {
    vi.mocked(repo.lockBookingByTicketCode).mockResolvedValue(null);

    const err = await httpErrorOf(createCheckIn(input));

    expect(err.status).toBe(404);
    expect(err.detail).toContain("billet-abc");
    expect(repo.insertCheckIn).not.toHaveBeenCalled();
  });

  it("409 si le billet a déjà été scanné (violation UNIQUE 23505)", async () => {
    vi.mocked(repo.lockBookingByTicketCode).mockResolvedValue(booking("used"));
    vi.mocked(repo.insertCheckIn).mockRejectedValue(dbError("23505", "check_ins_booking_id_key"));

    const err = await httpErrorOf(createCheckIn(input));

    expect(err.status).toBe(409);
    expect(repo.setBookingStatus).not.toHaveBeenCalled();
  });

  it.each(["pending", "cancelled", "expired", "used"])(
    "422 si la réservation est %s, sans changer son statut",
    async (status) => {
      vi.mocked(repo.lockBookingByTicketCode).mockResolvedValue(booking(status));
      vi.mocked(repo.insertCheckIn).mockResolvedValue(checkIn);

      const err = await httpErrorOf(createCheckIn(input));

      expect(err.status).toBe(422);
      expect(err.detail).toContain(status);
      expect(repo.setBookingStatus).not.toHaveBeenCalled();
    },
  );

  it("404 si le membre du staff n'existe pas (clé étrangère staff_id)", async () => {
    vi.mocked(repo.lockBookingByTicketCode).mockResolvedValue(booking("confirmed"));
    vi.mocked(repo.insertCheckIn).mockRejectedValue(dbError("23503", "check_ins_staff_id_fkey"));

    const err = await httpErrorOf(createCheckIn(input));

    expect(err.status).toBe(404);
    expect(err.detail).toContain("Utilisateur 3");
  });

  it("laisse passer une erreur inattendue (500 via le gestionnaire d'erreurs)", async () => {
    const unexpected = dbError("23503", "autre_contrainte");
    vi.mocked(repo.lockBookingByTicketCode).mockResolvedValue(booking("confirmed"));
    vi.mocked(repo.insertCheckIn).mockRejectedValue(unexpected);

    await expect(createCheckIn(input)).rejects.toBe(unexpected);
  });
});

describe("listCheckIns", () => {
  it("transmet le filtre au repository", async () => {
    vi.mocked(repo.findCheckIns).mockResolvedValue([checkIn]);

    await expect(listCheckIns({ bookingId: 7 })).resolves.toEqual([checkIn]);
    expect(repo.findCheckIns).toHaveBeenCalledWith({ bookingId: 7 });
  });
});

describe("getCheckIn", () => {
  it("renvoie le check-in trouvé", async () => {
    vi.mocked(repo.findCheckInById).mockResolvedValue(checkIn);
    await expect(getCheckIn(1)).resolves.toEqual(checkIn);
  });

  it("404 si le check-in n'existe pas", async () => {
    vi.mocked(repo.findCheckInById).mockResolvedValue(null);
    const err = await httpErrorOf(getCheckIn(42));
    expect(err.status).toBe(404);
    expect(err.detail).toContain("Check-in 42");
  });
});

describe("deleteCheckIn", () => {
  it("supprime le check-in et remet la réservation en confirmed", async () => {
    vi.mocked(repo.deleteCheckInById).mockResolvedValue(7);

    await expect(deleteCheckIn(1)).resolves.toBeUndefined();

    expect(repo.deleteCheckInById).toHaveBeenCalledWith(1, client);
    expect(repo.setBookingStatus).toHaveBeenCalledWith(7, "confirmed", client);
  });

  it("404 si le check-in n'existe pas, sans toucher aux réservations", async () => {
    vi.mocked(repo.deleteCheckInById).mockResolvedValue(null);

    const err = await httpErrorOf(deleteCheckIn(42));

    expect(err.status).toBe(404);
    expect(repo.setBookingStatus).not.toHaveBeenCalled();
  });
});
