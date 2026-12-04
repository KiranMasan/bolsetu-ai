
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { hashToken } from "@/lib/auth/tokens";
import { checkRateLimit } from "@/lib/auth/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resetSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/i, "Invalid reset token"),
  password: z
    .string()
    .min(12, "Password must contain at least 12 characters")
    .max(128, "Password is too long")
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 1024,
      "Password is too long",
    ),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = resetSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid reset details. Check your password and reset link." },
        { status: 400 },
      );
    }

    const { token, password } = parsed.data;

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";

    const rateLimit = await checkRateLimit({
      identifier: ip,
      action: "reset_password_ip",
      maxAttempts: 10,
      windowMs: 15 * 60 * 1000,
      blockMs: 15 * 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please try again later." },
        { status: 429 },
      );
    }

    const tokenHash = hashToken(token);
    const now = new Date();

    const resetRecord = await prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: now },
      },
      select: {
        id: true,
        userId: true,
      },
    });

    if (!resetRecord) {
      return NextResponse.json(
        { error: "This reset link is invalid, expired, or already used. Please request a new one." },
        { status: 400 },
      );
    }

    // Perform expensive password hashing before opening the transaction.
    const passwordHash = await hashPassword(password);

    const updated = await prisma.$transaction(async (tx) => {
      // Only one request can consume this reset token.
      const consumed = await tx.passwordResetToken.updateMany({
        where: {
          id: resetRecord.id,
          tokenHash,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: {
          usedAt: new Date(),
        },
      });

      if (consumed.count !== 1) {
        return false;
      }

      await tx.user.update({
        where: { id: resetRecord.userId },
        data: { passwordHash },
      });

      // Revoke every existing session for this user.
      await tx.session.deleteMany({
        where: { userId: resetRecord.userId },
      });

      // Invalidate any other outstanding password reset links.
      await tx.passwordResetToken.updateMany({
        where: {
          userId: resetRecord.userId,
          id: { not: resetRecord.id },
          usedAt: null,
        },
        data: {
          usedAt: new Date(),
        },
      });

      return true;
    });

    if (!updated) {
      return NextResponse.json(
        { error: "This reset link is invalid, expired, or already used. Please request a new one." },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { message: "Your password has been reset successfully. Please log in with your new password." },
      { status: 200 },
    );
  } catch (error) {
    console.error("Reset password error:", error);

    return NextResponse.json(
      { error: "Unable to reset your password right now." },
      { status: 500 },
    );
  }
}
