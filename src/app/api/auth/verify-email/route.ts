
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function verificationPage(message: string, success: boolean) {
  const safeMessage = message.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char];
  });

  return new NextResponse(
    `<!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>BolSetu AI - Email Verification</title>
      </head>
      <body style="font-family:Arial,sans-serif;background:#f5f4fb;padding:40px 16px">
        <main style="max-width:480px;margin:60px auto;background:white;padding:32px;border-radius:16px;text-align:center">
          <h1>BolSetu AI</h1>
          <h2>${success ? "Email verified!" : "Email verification"}</h2>
          <p>${safeMessage}</p>
          ${success ? '<a href="/" style="display:inline-block;background:#5b45e0;color:white;padding:12px 24px;border-radius:8px;text-decoration:none">Continue to BolSetu AI</a>' : ""}
        </main>
      </body>
    </html>`,
    {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

// Display a confirmation page without consuming the token.
// This avoids email security scanners automatically verifying accounts.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
    return verificationPage(
      "This verification link is invalid.",
      false,
    );
  }

  return new NextResponse(
    `<!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Verify your BolSetu AI email</title>
      </head>
      <body style="font-family:Arial,sans-serif;background:#f5f4fb;padding:40px 16px">
        <main style="max-width:480px;margin:60px auto;background:white;padding:32px;border-radius:16px;text-align:center">
          <h1>BolSetu AI</h1>
          <h2>Verify your email address</h2>
          <p>Click below to confirm your email address.</p>
          <form method="POST" action="/api/auth/verify-email">
            <input type="hidden" name="token" value="${token}">
            <button type="submit" style="background:#5b45e0;color:white;padding:14px 24px;border:0;border-radius:8px;cursor:pointer">
              Verify my email
            </button>
          </form>
        </main>
      </body>
    </html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const token = formData.get("token");

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/i.test(token)
    ) {
      return verificationPage(
        "This verification link is invalid.",
        false,
      );
    }

    const tokenHash = hashToken(token);
    const now = new Date();

    const record =
      await prisma.emailVerificationToken.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          userId: true,
          expiresAt: true,
          usedAt: true,
        },
      });

    if (
      !record ||
      record.usedAt ||
      record.expiresAt <= now
    ) {
      return verificationPage(
        "This link is invalid, expired, or has already been used. Please request a new verification email.",
        false,
      );
    }

    const verified = await prisma.$transaction(async (tx) => {
      const consumed =
        await tx.emailVerificationToken.updateMany({
          where: {
            id: record.id,
            usedAt: null,
            expiresAt: { gt: now },
          },
          data: {
            usedAt: now,
          },
        });

      if (consumed.count !== 1) {
        return false;
      }

      await tx.user.update({
        where: { id: record.userId },
        data: {
          emailVerifiedAt: now,
        },
      });

      return true;
    });

    if (!verified) {
      return verificationPage(
        "This verification link has expired or has already been used.",
        false,
      );
    }

    return verificationPage(
      "Your email address has been successfully verified. You can now continue to BolSetu AI.",
      true,
    );
  } catch (error) {
    console.error("Email verification error:", error);

    return verificationPage(
      "We couldn't verify your email right now. Please try again later.",
      false,
    );
  }
}
