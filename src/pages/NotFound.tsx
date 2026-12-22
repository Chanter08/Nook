import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return <main className="px-5 pb-28 pt-16 text-center">
    <h1 className="text-2xl font-semibold">Page not found</h1>
    <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">This address isn't part of Nook.</p>
    <Link to="/" className="mt-5 inline-block rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white dark:bg-emerald-700">Go to Home</Link>
  </main>;
}
