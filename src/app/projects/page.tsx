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

const PLANNED = [
  { slug: "metrolink", name: "MetroLink", note: "Swords ↔ Charlemont" },
  {
    slug: "childrens-hospital",
    name: "New Children's Hospital",
    note: "St James's site",
  },
  { slug: "bus-connects-dublin", name: "BusConnects Dublin", note: "Core bus corridors" },
  {
    slug: "national-broadband-plan",
    name: "National Broadband Plan",
    note: "Rural rollout",
  },
];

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
        <h2 className={`${heading} mb-3`}>Planned</h2>
        <p className={`mb-3 text-sm ${muted}`}>
          These are the next case studies queued for authoring. Each will follow
          the same schema: timeline, alignments, impacts, obligations, citizen
          objections, comparables.
        </p>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PLANNED.map((p) => (
            <li
              key={p.slug}
              className="rounded border border-dashed border-[var(--codex-border)] p-3 text-sm"
            >
              <span className="font-medium">{p.name}</span>
              <span className={`ml-2 text-xs ${muted}`}>· {p.note}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
