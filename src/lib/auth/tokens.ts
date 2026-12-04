
import {
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export function generateSecureToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashToken(token: string): string {
  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

export function verifyTokenHash(
  token: string,
  storedHash: string,
): boolean {
  if (!token || !storedHash || !/^[a-f0-9]{64}$/i.test(storedHash)) {
    return false;
  }

  const generatedHash = hashToken(token);

  return timingSafeEqual(
    Buffer.from(generatedHash, "hex"),
    Buffer.from(storedHash, "hex"),
  );
}
