import { Link } from "react-router-dom";
import { Sprout } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-[75vh] flex items-center justify-center px-4 text-center">
      <section className="max-w-md space-y-4">
        <span className="w-12 h-12 rounded-2xl bg-forest text-paper flex items-center justify-center mx-auto">
          <Sprout className="w-6 h-6" />
        </span>
        <p className="font-mono text-sm font-semibold text-soil">404 — PAGE NOT FOUND</p>
        <h1 className="text-3xl font-display font-bold text-ink">
          This field hasn&apos;t been planted yet.
        </h1>
        <p className="text-sm text-ink/70">
          The page you&apos;re looking for doesn&apos;t exist or may have moved.
        </p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 rounded-xl bg-forest text-paper font-semibold text-sm hover:bg-leaf transition"
        >
          Return Home
        </Link>
      </section>
    </main>
  );
}
