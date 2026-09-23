import { NextRequest, NextResponse } from "next/server";
import { createAdminToken, setAdminCookie } from "@/lib/auth";

export async function POST(req: NextRequest) {
  let username: unknown;
  let password: unknown;

  try {
    const body = await req.json();
    username = body?.username;
    password = body?.password;
  } catch {
    return NextResponse.json(
      { error: "We couldn't read your login request. Please refresh the page and try again." },
      { status: 400 }
    );
  }

  if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password) {
    return NextResponse.json(
      { error: "Please enter both your username and password." },
      { status: 400 }
    );
  }

  const adminUser = process.env.ADMIN_USERNAME;
  const adminPass = process.env.ADMIN_PASSWORD;

  if (!adminUser || !adminPass) {
    console.error("Login misconfigured: ADMIN_USERNAME and/or ADMIN_PASSWORD env vars are not set.");
    return NextResponse.json(
      { error: "Admin login isn't configured yet. Please contact the site administrator." },
      { status: 500 }
    );
  }

  if (username.trim() !== adminUser || password !== adminPass) {
    return NextResponse.json(
      { error: "Incorrect username or password. Please check your details and try again." },
      { status: 401 }
    );
  }

  try {
    const token = await createAdminToken(username.trim());
    await setAdminCookie(token);
  } catch (err) {
    console.error("Login error — failed to create/set admin session:", err);
    return NextResponse.json(
      { error: "We couldn't sign you in right now. Please try again in a moment." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
