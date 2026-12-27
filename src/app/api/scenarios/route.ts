import { NextRequest, NextResponse } from "next/server";
import { validateWorkload } from "@/lib/estimate";
import {
  listScenarios, saveScenario, storageConfigured, storageError, uuidPattern,
} from "@/lib/scenarios";

const cookieName = "cloudwise_library";

function libraryToken(request: NextRequest) {
  const token = request.cookies.get(cookieName)?.value;
  return token && uuidPattern.test(token) ? token : undefined;
}

export async function GET(request: NextRequest) {
  if (!storageConfigured()) return storageError();
  const token = libraryToken(request);
  try {
    const scenarios = token ? await listScenarios(token) : [];
    return Response.json({ scenarios }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return storageError();
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return Response.json({ error: "Send an application/json body." }, { status: 415 });
  }
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 80 || name.includes("\0")) {
    return Response.json({ error: "Enter a scenario name of 1 to 80 characters." }, { status: 400 });
  }
  let workload;
  try {
    workload = validateWorkload(body.workload);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid workload.";
    return Response.json({ error: message }, { status: 400 });
  }
  const token = libraryToken(request) ?? crypto.randomUUID();
  try {
    const scenario = await saveScenario(token, name, workload);
    const response = NextResponse.json({ scenario }, { status: 201 });
    response.cookies.set(cookieName, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/api/scenarios",
      maxAge: 365 * 24 * 60 * 60,
    });
    return response;
  } catch {
    return storageError();
  }
}
