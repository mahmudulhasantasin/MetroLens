import Link from "next/link";
import { MapPin } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto my-12 w-full max-w-[480px] border border-[var(--rule-ink)] bg-[var(--sheet)]">
      <div className="flex items-center justify-between border-b-2 border-[var(--ink)] px-5 py-2">
        <span className="dateline text-[var(--ink-3)]">Record lookup</span>
        <span className="dateline text-[var(--press)]">404</span>
      </div>
      <div className="px-6 py-8">
        <span className="flex h-9 w-9 items-center justify-center border border-[var(--rule-2)] text-[var(--press)]">
          <MapPin className="h-4 w-4" aria-hidden="true" />
        </span>
        <h1 className="display mt-4 text-[26px] text-[var(--ink)]">Page not found</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-3)]">
          The route you requested does not exist or may have moved.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/" className={buttonClasses("primary", "md")}>
            Return Home
          </Link>
          <Link href="/map" className={buttonClasses("outline", "md")}>
            Open Public Map
          </Link>
        </div>
      </div>
    </div>
  );
}
