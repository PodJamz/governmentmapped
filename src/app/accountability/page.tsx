import type { Metadata } from "next";
import Link from "next/link";
import { CodexShell } from "@/components/CodexShell";
import { AccountabilitySurface } from "@/components/accountability/AccountabilitySurface";
import { systems } from "@/lib/systems-data";

export const metadata: Metadata = {
  title: "Accountability ledger — Government of Ireland",
  description:
    "Government commitments, officeholders and decomposable delivery scores for the Irish public sector.",
};

const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

export default function AccountabilityPage() {
  return (
    <CodexShell>
      <AccountabilitySurface />
      <section className="mx-auto max-w-5xl px-4 pb-12 md:px-8">
        <div className="codex-frame rounded-none p-4">
          <p className="codex-label mb-2">Systems</p>
          {systems.length === 0 ? (
            <p className="text-sm text-[var(--codex-ink-muted)]">No system maps yet.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {systems.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/accountability/system/${s.id}/`}
                    className="block rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-2.5 py-2 transition-colors hover:border-[var(--codex-gold)]"
                  >
                    <span className={`block font-[family-name:var(--font-cormorant)] text-sm font-semibold ${link}`}>
                      {s.title}
                    </span>
                    <span className="mt-1 block text-[11px] text-[var(--codex-ink-muted)]">
                      {s.steps.length} step{s.steps.length === 1 ? "" : "s"} · {s.edgesUsed.length} edge{s.edgesUsed.length === 1 ? "" : "s"} used
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </CodexShell>
  );
}
