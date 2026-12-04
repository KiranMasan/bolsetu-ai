
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { generateSecureToken, hashToken } from "@/lib/auth/tokens";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { sendPasswordResetEmail } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().email().max(320)
    .transform((value) => value.toLowerCase()),
});

const genericResponse = {
  message:
    "If an eligible account exists, password reset instructions will be sent.",
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 },
      );
    }

    const { email } = parsed.data;

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";

    const ipLimit = await checkRateLimit({
      identifier: ip,
      action: "forgot_password_ip",
      maxAttempts: 10,
      windowMs: 60 * 60 * 1000,
      blockMs: 60 * 60 * 1000,
    });

    if (!ipLimit.allowed) {
      return NextResponse.json(
        genericResponse,
        { status: 202 },
      );
    }

    const emailLimit = await checkRateLimit({
      identifier: email,
      action: "forgot_password_email",
      maxAttempts: 3,
      windowMs: 60 * 60 * 1000,
      blockMs: 60 * 60 * 1000,
    });

    if (!emailLimit.allowed) {
      return NextResponse.json(
        genericResponse,
        { status: 202 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerifiedAt: true,
        passwordHash: true,
      },
    });

    // Do not reveal whether an account exists.
    if (!user || !user.emailVerifiedAt || !user.passwordHash) {
      return NextResponse.json(genericResponse, { status: 202 });
    }

    const token = generateSecureToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    // Replace previous unused reset links.
    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: {
          userId: user.id,
          usedAt: null,
        },
        data: {
          usedAt: new Date(),
        },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
    });

    const appUrl = process.env.APP_URL;

    if (!appUrl) {
      throw new Error("APP_URL is not configured");
    }

    const resetUrl = new URL(
      "/reset-password",
      appUrl,
    );

    resetUrl.searchParams.set("token", token);

    await sendPasswordResetEmail({
      to: user.email,
      name: user.name || "there",
      resetUrl: resetUrl.toString(),
    });

    return NextResponse.json(genericResponse, { status: 202 });
  } catch (error) {
    console.error("Forgot password error:", error);

    return NextResponse.json(
      { error: "Unable to process your request right now." },
      { status: 500 },
    );
  }
}
