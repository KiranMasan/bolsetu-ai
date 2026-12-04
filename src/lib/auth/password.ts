
import { randomBytes } from "node:crypto";
import { argon2id, argon2Verify } from "hash-wasm";

const ARGON2_CONFIG = {
  parallelism: 1,
  iterations: 2,
  memorySize: 19 * 1024,
  hashLength: 32,
  outputType: "encoded" as const,
};

const SALT_BYTES = 16;

export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== "string" || password.length === 0) {
    throw new Error("Password must not be empty");
  }

  if (Buffer.byteLength(password, "utf8") > 1024) {
    throw new Error("Password is too long");
  }

  const salt = randomBytes(SALT_BYTES);

  const hash = await argon2id({
    password,
    salt,
    ...ARGON2_CONFIG,
  });

  return hash as string;
}

export async function verifyPasswordHash(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (!password || !storedHash) {
    return false;
  }

  try {
    return await argon2Verify({
      password,
      hash: storedHash,
    });
  } catch {
    return false;
  }
}
