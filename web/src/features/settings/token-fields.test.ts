import { expect, it } from "vitest";
import { tokenStatus, validPublicKeyFormat } from "./token-fields";

it("checks only the transport format of an uncompressed public key", () => {
  const payload = "A".repeat(85);
  expect(validPublicKeyFormat(` BA${payload} `)).toBe(true);
  expect(validPublicKeyFormat(`BP${payload}`)).toBe(true);
  for (const invalid of [
    "",
    "invalid",
    `BQ${payload}`,
    `BA${payload}=`,
    `BA${payload.slice(1)}`,
    `BA${payload.slice(1)}/`,
  ]) {
    expect(validPublicKeyFormat(invalid)).toBe(false);
  }
});
it("shows expiration on the boundary and prioritizes revocation", () => {
  const expiresAt = "2026-10-01T00:00:00.000Z";
  const now = Date.parse(expiresAt);
  expect(tokenStatus({ expiresAt: null, revokedAt: null }, now)).toBe("active");
  expect(tokenStatus({ expiresAt, revokedAt: null }, now - 1)).toBe("active");
  expect(tokenStatus({ expiresAt, revokedAt: null }, now)).toBe("expired");
  expect(tokenStatus({ expiresAt, revokedAt: expiresAt }, now)).toBe("revoked");
});
