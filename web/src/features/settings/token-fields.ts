import type { ApiTokenMeta } from "@server/api/contract";

// Only check the wire format here. The API validates the public key on import.
export function validPublicKeyFormat(value: string) {
  return /^B[A-P][A-Za-z0-9_-]{85}$/.test(value.trim());
}

export function tokenStatus(token: Pick<ApiTokenMeta, "revokedAt" | "expiresAt">, now: number) {
  if (token.revokedAt) return "revoked";
  if (token.expiresAt && Date.parse(token.expiresAt) <= now) return "expired";
  return "active";
}
