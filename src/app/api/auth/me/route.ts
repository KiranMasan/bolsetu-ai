
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getCurrentSession();

    if (!session) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { status: 200 },
      );
    }

    if (!session.user.emailVerifiedAt) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { status: 200 },
      );
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
      },
    });
  } catch (error) {
    console.error("Session check error:", error);

    return NextResponse.json(
      { error: "Unable to check authentication status." },
      { status: 500 },
    );
  }
}
