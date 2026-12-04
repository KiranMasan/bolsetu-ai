
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyPasswordHash } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/auth/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().trim().email().max(320)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

const genericError = "Invalid email or password.";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: genericError },
        { status: 400 },
      );
    }

    const { email, password } = parsed.data;

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";

    const ipLimit = await checkRateLimit({
    identifier: ip,
    action: "login_ip",
    maxAttempts: 30,
    windowMs: 15 * 60 * 1000,
    blockMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429 },
      );
    }

    const emailLimit = await checkRateLimit({
    identifier: email,
    action: "login_email",
    maxAttempts: 10,
    windowMs: 15 * 60 * 1000,
    blockMs: 15 * 60 * 1000,
    });

    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        passwordHash: true,
        emailVerifiedAt: true,
      },
    });

    if (
      !user ||
      !user.passwordHash ||
      !(await verifyPasswordHash(password, user.passwordHash))
    ) {
      return NextResponse.json(
        { error: genericError },
        { status: 401 },
      );
    }

    if (!user.emailVerifiedAt) {
      return NextResponse.json(
        { error: "Please verify your email address before logging in." },
        { status: 403 },
      );
    }

    await createSession(user.id);

    return NextResponse.json(
      { message: "Login successful." },
      { status: 200 },
    );
  } catch (error) {
    console.error("Login error:", error);

    return NextResponse.json(
      { error: "Unable to log in right now. Please try again." },
      { status: 500 },
    );
  }
}
