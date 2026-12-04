import Link from "next/link";
import { MapPin } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

export default function NotFound() {
  return (
    <Card className="mx-auto my-14 max-w-md">
      <CardContent className="flex flex-col items-center py-10 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-subtle)] text-[var(--accent)]">
          <MapPin className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[var(--fg)]">Page not found</h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          The route you requested does not exist or may have moved.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/" className={buttonClasses("primary", "md")}>
            Return Home
          </Link>
          <Link href="/map" className={buttonClasses("outline", "md")}>
            Open Public Map
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
