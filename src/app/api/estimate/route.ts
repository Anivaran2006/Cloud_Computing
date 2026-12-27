import { estimate, validateWorkload } from "@/lib/estimate";

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return Response.json({ error: "Use Content-Type application/json." }, { status: 415 });
  }
  const input = await request.json().catch(() => null);
  try {
    return Response.json(estimate(validateWorkload(input)));
  } catch (error) {
    return Response.json({
      error: error instanceof Error ? error.message : "Invalid workload.",
    }, { status: 400 });
  }
}
