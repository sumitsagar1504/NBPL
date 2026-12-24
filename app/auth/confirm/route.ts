import { NextRequest, NextResponse } from "next/server";
import { auth, configured } from "@/lib/store";
export async function GET(request: NextRequest) {
  if (!configured)
    return NextResponse.redirect(new URL("/admin/login", request.url));
  const params = request.nextUrl.searchParams,
    client = await auth();
  const code = params.get("code"),
    token_hash = params.get("token_hash");
  const result = code
    ? await client.auth.exchangeCodeForSession(code)
    : token_hash
      ? await client.auth.verifyOtp({ type: "recovery", token_hash })
      : null;
  return NextResponse.redirect(
    new URL(
      result && !result.error ? "/admin/recovery" : "/admin/login",
      request.url,
    ),
  );
}
