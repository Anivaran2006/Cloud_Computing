import { getScenario, storageError } from "@/lib/scenarios";

// Knowing the UUID grants read access to one snapshot, never its owner's library.
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const scenario = await getScenario(id);
    if (!scenario) return Response.json({ error: "Scenario not found." }, { status: 404 });
    return Response.json({ scenario }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return storageError();
  }
}
