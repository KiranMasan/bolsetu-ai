
import { createHash, randomUUID } from "node:crypto";
import { prisma } from "../db";

type RateLimitOptions = {
  identifier: string;
  action: string;
  maxAttempts: number;
  windowMs: number;
  blockMs: number;
};

type RateLimitRow = {
  attempts: number;
  blockedUntil: Date | null;
};

export async function checkRateLimit({
  identifier,
  action,
  maxAttempts,
  windowMs,
  blockMs,
}: RateLimitOptions): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
}> {
  if (
    !identifier.trim() ||
    !action.trim() ||
    !Number.isInteger(maxAttempts) ||
    maxAttempts < 1 ||
    !Number.isFinite(windowMs) ||
    windowMs <= 0 ||
    !Number.isFinite(blockMs) ||
    blockMs <= 0
  ) {
    throw new Error("Invalid rate-limit configuration");
  }

  const hashedIdentifier = createHash("sha256")
    .update(identifier.trim().toLowerCase())
    .digest("hex");

  const rows = await prisma.$queryRaw<RateLimitRow[]>`
    INSERT INTO "AuthRateLimit" (
      "id",
      "identifier",
      "action",
      "attempts",
      "windowStart",
      "createdAt",
      "updatedAt"
    )
    VALUES (
      ${randomUUID()}::uuid,
      ${hashedIdentifier},
      ${action},
      1,
      NOW(),
      NOW(),
      NOW()
    )
    ON CONFLICT ("identifier", "action")
    DO UPDATE SET
      "attempts" = CASE
        WHEN "AuthRateLimit"."blockedUntil" > NOW()
          THEN "AuthRateLimit"."attempts"
        WHEN
          "AuthRateLimit"."windowStart"
            <= NOW() - (${windowMs} * INTERVAL '1 millisecond')
          OR (
            "AuthRateLimit"."blockedUntil" IS NOT NULL
            AND "AuthRateLimit"."blockedUntil" <= NOW()
          )
          THEN 1
        ELSE "AuthRateLimit"."attempts" + 1
      END,

      "windowStart" = CASE
        WHEN "AuthRateLimit"."blockedUntil" > NOW()
          THEN "AuthRateLimit"."windowStart"
        WHEN
          "AuthRateLimit"."windowStart"
            <= NOW() - (${windowMs} * INTERVAL '1 millisecond')
          OR (
            "AuthRateLimit"."blockedUntil" IS NOT NULL
            AND "AuthRateLimit"."blockedUntil" <= NOW()
          )
          THEN NOW()
        ELSE "AuthRateLimit"."windowStart"
      END,

      "blockedUntil" = CASE
        WHEN "AuthRateLimit"."blockedUntil" > NOW()
          THEN "AuthRateLimit"."blockedUntil"
        WHEN
          "AuthRateLimit"."windowStart"
            <= NOW() - (${windowMs} * INTERVAL '1 millisecond')
          OR (
            "AuthRateLimit"."blockedUntil" IS NOT NULL
            AND "AuthRateLimit"."blockedUntil" <= NOW()
          )
          THEN NULL
        WHEN "AuthRateLimit"."attempts" + 1 > ${maxAttempts}
          THEN NOW() + (${blockMs} * INTERVAL '1 millisecond')
        ELSE NULL
      END,

      "updatedAt" = NOW()

    RETURNING "attempts", "blockedUntil"
  `;

  const result = rows[0];

  if (!result) {
    throw new Error("Rate-limit operation failed");
  }

  const currentlyBlocked =
    result.blockedUntil !== null &&
    result.blockedUntil.getTime() > Date.now();

  return {
    allowed: result.attempts <= maxAttempts && !currentlyBlocked,
    retryAfterSeconds: currentlyBlocked
      ? Math.max(
          1,
          Math.ceil(
            (result.blockedUntil!.getTime() - Date.now()) / 1000,
          ),
        )
      : 0,
  };
}
