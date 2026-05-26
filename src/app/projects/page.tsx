import type { Metadata } from "next";
import Link from "next/link";
import { projects } from "@/lib/projects-data";
import { projectHref } from "@/lib/projects-routes";

export const metadata: Metadata = {
  title: "Project case studies — Government of Ireland",
  description:
    "Structured case studies of large public projects: timeline, impacts, EU obligations and citizen objections, decomposed into sourced facts.",
};

const muted = "text-[var(--codex-ink-muted)]";
const card =
  "rounded border border-[var(--codex-border)] bg-[var(--codex-paper)]/40 p-5 transition hover:border-[var(--codex-gold)]";
const heading =
  "font-[family-name:var(--font-cinzel)] text-xs font-semibold uppercase tracking-[0.2em]";

const STATUS_LABEL: Record<string, string> = {
  announced: "Announced",
  consultation: "Consultation",
  design: "Design",
  planning: "Planning",
  construction: "Construction",
  stalled: "Stalled",
  abandoned: "Abandoned",
  delivered: "Delivered",
  reannounced: "Re-announced",
};

type ComingSoonEntry = {
  name: string;
  sector: string;
  tagline: string;
};

const COMING_SOON: ComingSoonEntry[] = [];

export default function ProjectsIndexPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <header>
        <p className={`text-xs uppercase tracking-[0.2em] ${muted}`}>
          Project case studies
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-cinzel)] text-3xl">
          Chaos to clarity
        </h1>
        <p className="mt-3 text-sm leading-relaxed">
          When a citizen flags a contentious public project — a rail line, a
          hospital, a capital programme — we decompose it into sourced facts:
          timeline, ownership, environmental and heritage impacts, EU
          obligations, comparable delays, and the citizen objections
          themselves. Every fact carries a citation.
        </p>
      </header>

      <section className="mt-8">
        <h2 className={`${heading} mb-3`}>Published</h2>
        <div className="grid grid-cols-1 gap-3">
          {projects.map((p) => (
            <Link key={p.id} href={projectHref(p.id)} className={card}>
              <p className={`text-[0.65rem] uppercase tracking-[0.2em] ${muted}`}>
                {p.sector} · {STATUS_LABEL[p.status] ?? p.status}
              </p>
              <h3 className="mt-1 text-lg font-semibold">{p.name}</h3>
              <p className="mt-1 text-sm leading-relaxed">{p.tagline}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className={`${heading} mb-1`}>Coming soon</h2>
        <p className={`mb-4 text-xs leading-relaxed ${muted}`}>
          These case studies are in research or authoring — each one will
          receive the same sourced treatment as the published set above.
        </p>
        <div className="grid grid-cols-1 gap-2">
          {COMING_SOON.map((item) => (
            <div
              key={item.name}
              className="rounded border border-[var(--codex-border)] border-dashed p-4 opacity-60"
            >
              <p className={`text-[0.65rem] uppercase tracking-[0.2em] ${muted}`}>
                {item.sector}
              </p>
              <h3 className="mt-1 text-base font-semibold">{item.name}</h3>
              <p className={`mt-1 text-sm leading-relaxed ${muted}`}>
                {item.tagline}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
