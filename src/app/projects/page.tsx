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

const COMING_SOON: ComingSoonEntry[] = [
  {
    name: "Sláintecare",
    sector: "Health",
    tagline:
      "Ireland's decade-long plan to build a universal, single-tier health service. Over 900,000 people on waiting lists; GP access rationed; hospital beds still below EU norms.",
  },
  {
    name: "Housing for All",
    sector: "Housing",
    tagline:
      "The government's flagship housing strategy: targets, Land Development Agency output, Help-to-Buy costs, social housing delivery versus promise.",
  },
  {
    name: "DART+ & DART Underground",
    sector: "Transport",
    tagline:
      "A €9 billion electrification and city-centre tunnel project 20+ years in planning. Scoping, cost escalation, and the case for and against the underground option.",
  },
  {
    name: "Mica & Pyrite Redress Scheme",
    sector: "Housing · Rights",
    tagline:
      "Defective concrete blocks have destroyed thousands of homes in Donegal and Mayo. Redress scheme delays, payment caps, and the households still waiting.",
  },
  {
    name: "Mother and Baby Homes Redress",
    sector: "Justice · Rights",
    tagline:
      "Implementation of payments following the Commission of Investigation report. Who qualifies, who is excluded, and how long survivors are being made to wait.",
  },
  {
    name: "International Protection & Asylum",
    sector: "Migration · Rights",
    tagline:
      "IPAS accommodation failures, tented camps, processing backlogs, and the community tensions created by an under-resourced system.",
  },
  {
    name: "M20 Cork–Limerick Motorway",
    sector: "Transport · Environment",
    tagline:
      "Ireland's largest road project at over €5 billion. Climate obligations, land acquisition disputes, and whether a motorway is the right answer for the Atlantic corridor.",
  },
  {
    name: "CAMHS & Mental Health Services",
    sector: "Health",
    tagline:
      "Child and adolescent mental health waiting lists, HSE staffing failures, and the gap between A Vision for Change commitments and funded reality.",
  },
  {
    name: "Uisce Éireann — Lead Pipes & Wastewater",
    sector: "Infrastructure · Environment",
    tagline:
      "Thousands of homes still served by lead water mains; EPA enforcement against wastewater discharges into rivers and coasts; the investment timeline.",
  },
  {
    name: "National Childcare Scheme",
    sector: "Social · Early Years",
    tagline:
      "Core Funding model, sector viability, staff pay, and whether childcare affordability reforms are reaching the families who need them most.",
  },
  {
    name: "Drug Law Reform",
    sector: "Justice · Public Health",
    tagline:
      "Citizens' Assembly recommendation for decriminalisation. Government response, the health-led versus criminal-justice divide, and comparative evidence from Portugal.",
  },
  {
    name: "Cork Light Rail",
    sector: "Transport",
    tagline:
      "Feasibility study for a LUAS-style light rail network for Ireland's second city — a city that has waited for mass transit while Dublin has been built up around it.",
  },
  {
    name: "Grangegorman Development",
    sector: "Education · Urban",
    tagline:
      "Europe's largest urban regeneration project: TU Dublin's city campus, the national forensic hospital, and the slow delivery of promised public amenities.",
  },
  {
    name: "Rural Transport & Local Link",
    sector: "Transport · Rural",
    tagline:
      "Car dependency outside cities, Local Link expansion, and whether the Rural Opportunity transport plan is meeting people without access to public services.",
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
