import { notFound } from "next/navigation";
import { Screen } from "@/components/Workspace";

const pages = ["calculator", "costs", "simulator", "scenarios", "compare", "rules"] as const;

export const generateStaticParams = () => pages.map(view => ({ view }));

export default async function Page({ params }: { params: Promise<{ view: string }> }) {
  const { view } = await params;
  const page = pages.find(name => name === view);
  if (!page) notFound();
  return <Screen view={page} />;
}
