import { notFound } from "next/navigation";
import Link from "next/link";
import { getScenario } from "@/lib/scenarios";
import { Screen } from "@/components/Workspace";

export const dynamic = "force-dynamic";

export default async function ScenarioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scenario = await getScenario(id).catch(() => undefined);
  if (scenario === null) notFound();
  if (!scenario) return (
    <main className="panel mx-auto my-20 max-w-lg p-8">
      <h1 className="text-xl font-semibold">Scenario unavailable</h1>
      <p className="my-4 muted">We couldn’t reach Supabase. Check the server configuration or try this link again.</p>
      <Link className="btn" href="/">Back to dashboard</Link>
    </main>
  );
  return <Screen view="dashboard" shared={scenario} />;
}
