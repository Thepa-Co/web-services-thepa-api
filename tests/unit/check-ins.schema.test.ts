import { describe, expect, it } from "vitest";
import { checkInIdSchema, checkInQuerySchema, createCheckInSchema } from "../../src/check-ins/check-ins.schema.js";

describe("createCheckInSchema", () => {
  it("accepte { ticketCode, staffId } et retire les espaces du code", () => {
    expect(createCheckInSchema.parse({ ticketCode: " abc-123 ", staffId: 3 })).toEqual({
      ticketCode: "abc-123",
      staffId: 3,
    });
  });

  it.each([
    ["ticketCode manquant", { staffId: 3 }],
    ["ticketCode vide", { ticketCode: "   ", staffId: 3 }],
    ["ticketCode non textuel", { ticketCode: 42, staffId: 3 }],
    ["ancien corps bookingId", { bookingId: 7, staffId: 3 }],
    ["staffId manquant", { ticketCode: "abc" }],
    ["staffId en chaîne", { ticketCode: "abc", staffId: "3" }],
    ["staffId négatif", { ticketCode: "abc", staffId: -1 }],
    ["staffId décimal", { ticketCode: "abc", staffId: 1.5 }],
    ["champ inconnu", { ticketCode: "abc", staffId: 3, scannedAt: "2026-12-10T20:00:00Z" }],
  ])("refuse %s", (_cas, body) => {
    expect(createCheckInSchema.safeParse(body).success).toBe(false);
  });
});

describe("checkInQuerySchema", () => {
  it("convertit bookingId de la query string en nombre", () => {
    expect(checkInQuerySchema.parse({ bookingId: "7" })).toEqual({ bookingId: 7 });
  });

  it("accepte une query vide (pas de filtre)", () => {
    expect(checkInQuerySchema.parse({})).toEqual({});
  });

  it("refuse un bookingId non numérique", () => {
    expect(checkInQuerySchema.safeParse({ bookingId: "abc" }).success).toBe(false);
  });
});

describe("checkInIdSchema", () => {
  it("convertit l'id de l'URL en nombre", () => {
    expect(checkInIdSchema.parse("12")).toBe(12);
  });

  it.each(["0", "-3", "abc"])("refuse %s", (id) => {
    expect(checkInIdSchema.safeParse(id).success).toBe(false);
  });
});
