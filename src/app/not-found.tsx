import Link from "next/link";
export default function NotFound() {
  return <main className="panel mx-auto my-20 max-w-lg p-8">
    <h1 className="text-xl font-semibold">Page or scenario not found</h1>
    <p className="my-4 muted">Check that the full link has been copied.</p>
    <Link className="btn primary" href="/">Open dashboard</Link>
  </main>;
}
