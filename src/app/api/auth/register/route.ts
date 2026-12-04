
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { registerSchema } from "@/lib/auth/validation";
import { hashPassword } from "@/lib/auth/password";
import {
  generateSecureToken,
  hashToken,
} from "@/lib/auth/tokens";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { sendVerificationEmail } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUCCESS_MESSAGE =
  "If registration can be completed, a verification email will be sent.";

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function createVerificationUrl(token: string): string {
  const appUrl = process.env.APP_URL;

  if (!appUrl) {
    throw new Error("APP_URL is not configured");
  }

  const baseUrl = new URL(appUrl);

  if (
    baseUrl.protocol !== "https:" &&
    baseUrl.hostname !== "localhost"
  ) {
    throw new Error("APP_URL must use HTTPS");
  }

  const verificationUrl = new URL(
    "/api/auth/verify-email",
    baseUrl,
  );

  verificationUrl.searchParams.set("token", token);

  return verificationUrl.toString();
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid registration details.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { name, email, password } = parsed.data;

    // Apply an IP-based limit when the hosting proxy provides an IP.
    const forwardedFor = request.headers.get("x-forwarded-for");
    const clientIp =
      forwardedFor?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip");

    if (clientIp) {
      const ipLimit = await checkRateLimit({
        identifier: clientIp,
        action: "register_ip",
        maxAttempts: 20,
        windowMs: 60 * 60 * 1000,
        blockMs: 30 * 60 * 1000,
      });

      if (!ipLimit.allowed) {
        return NextResponse.json(
          { error: "Too many requests. Please try again later." },
          {
            status: 429,
            headers: {
              "Retry-After": String(ipLimit.retryAfterSeconds),
            },
          },
        );
      }
    }

    // Apply an email-based registration limit.
    const emailLimit = await checkRateLimit({
      identifier: email,
      action: "register_email",
      maxAttempts: 5,
      windowMs: 60 * 60 * 1000,
      blockMs: 30 * 60 * 1000,
    });

    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        {
          status: 429,
          headers: {
            "Retry-After": String(emailLimit.retryAfterSeconds),
          },
        },
      );
    }

    let user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        emailVerifiedAt: true,
      },
    });

    // Create an account only if this email does not already exist.
    if (!user) {
      const passwordHash = await hashPassword(password);

      try {
        user = await prisma.user.create({
          data: {
            name,
            email,
            passwordHash,
          },
          select: {
            id: true,
            name: true,
            emailVerifiedAt: true,
          },
        });
      } catch (error) {
        if (!isUniqueConstraintError(error)) {
          throw error;
        }

        // Another request may have registered this email concurrently.
        user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            name: true,
            emailVerifiedAt: true,
          },
        });

        if (!user) {
          throw error;
        }
      }
    }

    // Do not disclose whether an account already exists or is verified.
    if (!user.emailVerifiedAt) {
      const token = generateSecureToken();
      const tokenHash = hashToken(token);
      const expiresAt = new Date(
        Date.now() + 24 * 60 * 60 * 1000,
      );

      // Invalidate earlier unused links before issuing a new one.
      await prisma.$transaction(async (tx) => {
        await tx.emailVerificationToken.updateMany({
          where: {
            userId: user.id,
            usedAt: null,
          },
          data: {
            usedAt: new Date(),
          },
        });

        await tx.emailVerificationToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
        });
      });

      const verificationUrl = createVerificationUrl(token);

      await sendVerificationEmail({
        to: email,
        name: user.name || name,
        verificationUrl,
      });
    }

    return NextResponse.json(
      { message: SUCCESS_MESSAGE },
      { status: 202 },
    );
  } catch (error) {
    console.error("Registration error:", error);

    return NextResponse.json(
      { error: "Registration could not be completed. Please try again later." },
      { status: 500 },
    );
  }
}
