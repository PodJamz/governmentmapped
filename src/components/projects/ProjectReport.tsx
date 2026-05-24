'use client';

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState, useRef } from "react";
import type {
  Project,
  ProjectMilestone,
  ProjectAlignment,
  ProjectImpact,
  ProjectObligation,
  CitizenObjection,
  ComparableProject,
  RelatedCommitmentRef,
} from "@/types/projects";
import type { EntityRef } from "@/types/accountability";
import { SourceCitations } from "@/components/SourceCitations";
import {
  getBodyName,
  getOfficeholder,
  getCommitment,
} from "@/lib/accountability-data";
import {
  commitmentHref,
  officeholderHref,
  bodyHref,
  partyHref,
  divisionHref,
  billHref,
  mandateHref,
} from "@/lib/accountability-routes";

// Dynamic import keeps the static bundle lean (deck.gl is ~1.1 MB gzipped).
const ProjectSimulation = dynamic(
  () => import("@/components/simulation/ProjectSimulation"),
  { ssr: false },
);

const muted = "text-[var(--codex-ink-muted)]";
const card =
  "rounded border border-[var(--codex-border)] bg-[var(--codex-paper)]/40 p-4";
const heading =
  "font-[family-name:var(--font-cinzel)] text-xs font-semibold uppercase tracking-[0.2em]";
const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

const STATUS_LABEL: Record<Project["status"], string> = {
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

const STATUS_BADGE: Record<Project["status"], string> = {
  announced: "border-amber-500/50 bg-amber-500/20 text-amber-200",
  consultation: "border-sky-500/50 bg-sky-500/20 text-sky-200",
  design: "border-zinc-400/45 bg-zinc-500/20 text-zinc-200",
  planning: "border-violet-500/50 bg-violet-500/20 text-violet-200",
  construction: "border-blue-500/50 bg-blue-500/20 text-blue-200",
  stalled: "border-orange-500/50 bg-orange-500/20 text-orange-200",
  abandoned: "border-stone-500/50 bg-stone-600/25 text-stone-300",
  delivered: "border-emerald-500/50 bg-emerald-500/20 text-emerald-200",
  reannounced: "border-rose-500/50 bg-rose-500/20 text-rose-200",
};

const SEVERITY_BADGE: Record<ProjectImpact["severity"], string> = {
  minor: "border-zinc-400/45 bg-zinc-500/20 text-zinc-200",
  moderate: "border-amber-500/50 bg-amber-500/20 text-amber-200",
  major: "border-orange-500/50 bg-orange-500/20 text-orange-200",
  severe: "border-red-500/50 bg-red-600/25 text-red-200",
};

function euro(v: number | undefined): string {
  if (v === undefined || v === null) return "—";
  if (v >= 1e9) return `€${(v / 1e9).toFixed(2)}bn`;
  if (v >= 1e6) return `€${(v / 1e6).toFixed(0)}m`;
  if (v >= 1e3) return `€${(v / 1e3).toFixed(0)}k`;
  return `€${v.toLocaleString()}`;
}

function entityHref(ref: EntityRef): string | null {
  switch (ref.kind) {
    case "officeholder":
      return officeholderHref(ref.id);
    case "body":
      return bodyHref(ref.id);
    case "party":
      return partyHref(ref.id);
    case "commitment":
      return commitmentHref(ref.id);
    case "mandate":
      return mandateHref(ref.id);
    case "division":
      return divisionHref(ref.id);
    case "bill":
      return billHref(ref.id);
  }
}

function entityLabel(ref: EntityRef): string {
  if (ref.kind === "officeholder") return getOfficeholder(ref.id)?.fullName ?? ref.id;
  if (ref.kind === "body") return getBodyName(ref.id) ?? ref.id;
  if (ref.kind === "commitment") return getCommitment(ref.id)?.title ?? ref.id;
  return ref.id;
}

function EntityChip({ entityRef }: { entityRef: EntityRef }) {
  const href = entityHref(entityRef);
  const label = entityLabel(entityRef);
  if (!href) return <span className="text-sm">{label}</span>;
  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-sm border border-[var(--codex-border)] bg-[var(--codex-paper)]/60 px-2 py-0.5 text-xs hover:border-[var(--codex-gold)]"
    >
      <span className={`mr-1.5 text-[10px] uppercase tracking-wide ${muted}`}>
        {entityRef.kind}
      </span>
      {label}
    </Link>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8">
      <h2 className={`${heading} mb-3`}>
        {title}
        {typeof count === "number" ? (
          <span className={`ml-2 text-[0.65rem] ${muted}`}>({count})</span>
        ) : null}
      </h2>
      {children}
    </section>
  );
}

function MilestoneCard({ m }: { m: ProjectMilestone }) {
  return (
    <article className={card}>
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <time className={`font-mono text-xs ${muted}`}>{m.date}</time>
        <h3 className="text-base font-semibold">{m.title}</h3>
        <span
          className={`rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${muted}`}
        >
          {m.kind}
        </span>
      </header>
      <p className="mt-2 text-sm leading-relaxed">{m.summary}</p>
      {m.actors && m.actors.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {m.actors.map((a, i) => (
            <EntityChip key={`${a.kind}-${a.id}-${i}`} entityRef={a} />
          ))}
        </div>
      ) : null}
      <SourceCitations sources={m.sources} />
    </article>
  );
}

function AlignmentCard({ a }: { a: ProjectAlignment }) {
  return (
    <article className={card}>
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-base font-semibold">{a.label}</h3>
        <span
          className={`rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${muted}`}
        >
          {a.variant}
        </span>
        {a.totalLengthKm ? (
          <span className={`text-xs ${muted}`}>{a.totalLengthKm.toFixed(1)} km</span>
        ) : null}
      </header>
      <ol className="mt-3 space-y-1 text-sm">
        {a.waypoints.map((w) => (
          <li key={w.id} className="flex items-baseline gap-2">
            <span
              aria-hidden
              className={`inline-block h-2 w-2 rounded-full ${
                w.served ? "bg-emerald-400" : "bg-red-500/70"
              }`}
            />
            <span className="font-medium">{w.name}</span>
            <span className={`text-xs ${muted}`}>· {w.kind}</span>
            {!w.served ? (
              <span className="text-xs text-red-300">not served</span>
            ) : null}
            {w.note ? <span className={`text-xs ${muted}`}>— {w.note}</span> : null}
          </li>
        ))}
      </ol>
      <SourceCitations sources={a.sources} />
    </article>
  );
}

function ImpactCard({ i }: { i: ProjectImpact }) {
  return (
    <article className={card}>
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-base font-semibold">{i.title}</h3>
        <span
          className={`rounded-sm border px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${SEVERITY_BADGE[i.severity]}`}
        >
          {i.severity}
        </span>
        <span
          className={`rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${muted}`}
        >
          {i.category}
        </span>
      </header>
      <p className="mt-2 text-sm leading-relaxed">{i.description}</p>
      {i.affectedAssets && i.affectedAssets.length > 0 ? (
        <div className="mt-3">
          <p className={`mb-1 text-[0.7rem] uppercase tracking-wider ${muted}`}>
            Affected assets
          </p>
          <ul className="space-y-1 text-sm">
            {i.affectedAssets.map((asset) => (
              <li key={asset.id}>
                <span className="font-medium">{asset.name}</span>
                <span className={`ml-2 text-xs ${muted}`}>
                  {asset.kind.replace(/-/g, " ")}
                  {asset.designatedBy ? ` · ${asset.designatedBy}` : ""}
                  {asset.designationRef ? ` · ${asset.designationRef}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {i.mitigation ? (
        <p className={`mt-3 text-sm ${muted}`}>
          <span className="font-semibold uppercase tracking-wider text-[0.7rem]">
            Sponsor mitigation:
          </span>{" "}
          {i.mitigation}
        </p>
      ) : null}
      {i.assessmentPublished === false ? (
        <p className="mt-2 text-xs text-amber-300">
          Environmental impact assessment not yet published.
        </p>
      ) : null}
      <SourceCitations sources={i.sources} />
    </article>
  );
}

function ObligationCard({ o }: { o: ProjectObligation }) {
  return (
    <article className={card}>
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-base font-semibold">
          {o.url ? (
            <a href={o.url} target="_blank" rel="noopener noreferrer" className={link}>
              {o.instrument}
            </a>
          ) : (
            o.instrument
          )}
        </h3>
        <span
          className={`rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${muted}`}
        >
          {o.source.replace(/-/g, " ")}
        </span>
      </header>
      <p className="mt-2 text-sm leading-relaxed">{o.obligation}</p>
      {o.consequenceIfBreached ? (
        <p className={`mt-2 text-xs ${muted}`}>
          <span className="font-semibold uppercase tracking-wider">If breached:</span>{" "}
          {o.consequenceIfBreached}
        </p>
      ) : null}
      <SourceCitations sources={o.sources} />
    </article>
  );
}

function ObjectionCard({ o }: { o: CitizenObjection }) {
  return (
    <article className={card}>
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-base font-semibold">{o.raisedBy}</h3>
        <time className={`font-mono text-xs ${muted}`}>{o.raisedAt}</time>
        <span
          className={`rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${muted}`}
        >
          {o.forum.replace(/-/g, " ")}
        </span>
      </header>
      <p className="mt-2 text-sm leading-relaxed">{o.summary}</p>
      {o.fullText ? (
        <details className="mt-2">
          <summary
            className={`cursor-pointer text-xs font-semibold uppercase tracking-wider ${muted}`}
          >
            Read the verbatim objection
          </summary>
          <blockquote className="mt-2 whitespace-pre-line border-l-2 border-[var(--codex-border)] pl-3 text-sm italic leading-relaxed">
            {o.fullText}
          </blockquote>
        </details>
      ) : null}
      <SourceCitations sources={o.sources} />
    </article>
  );
}

function ComparableCard({ c }: { c: ComparableProject }) {
  return (
    <article className={card}>
      <h3 className="text-base font-semibold">{c.name}</h3>
      <div className={`mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs ${muted}`}>
        {c.delayYears !== undefined ? (
          <span>{c.delayYears.toFixed(1)} yr delay</span>
        ) : null}
        {c.costOverrunEuros !== undefined ? (
          <span>{euro(c.costOverrunEuros)} overrun</span>
        ) : null}
      </div>
      <p className="mt-2 text-sm leading-relaxed">{c.note}</p>
      <SourceCitations sources={c.sources} />
    </article>
  );
}

function RelatedCommitmentRow({ r }: { r: RelatedCommitmentRef }) {
  const c = getCommitment(r.commitmentId);
  if (!c) return null;
  return (
    <li className={card}>
      <Link href={commitmentHref(c.id)} className={link}>
        {c.title}
      </Link>
      <p className={`mt-1 text-sm ${muted}`}>{r.relevance}</p>
    </li>
  );
}

export function ProjectReport({ project: p }: { project: Project }) {
  const ministers = p.responsibleOfficeholderIds
    .map((id) => getOfficeholder(id))
    .filter((o): o is NonNullable<typeof o> => !!o);
  const dept = p.leadDepartmentBodyId ? getBodyName(p.leadDepartmentBodyId) : null;
  const agency = p.leadAgencyBodyId ? getBodyName(p.leadAgencyBodyId) : null;

  const [simOpen, setSimOpen] = useState(false);
  // Capture ref to the launch button so we can restore focus when the sim closes.
  const launchBtnRef = useRef<HTMLButtonElement>(null);

  function openSim() {
    setSimOpen(true);
  }

  function closeSim() {
    setSimOpen(false);
    // Restore focus to the trigger after the overlay unmounts.
    requestAnimationFrame(() => {
      launchBtnRef.current?.focus();
    });
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {/* Simulation launcher */}
      <div style={{ marginBottom: '1.5rem' }}>
        <button
          ref={launchBtnRef}
          type="button"
          onClick={openSim}
          aria-haspopup="dialog"
          aria-expanded={simOpen}
          className="codex-btn focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            // 44×44 touch target for primary CTA.
            minWidth: 44,
            minHeight: 44,
            padding: '0.6rem 1.25rem',
            fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
            fontSize: '0.78rem',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--codex-ink, #1c1612)',
            background: 'var(--codex-parchment, #e8dcc4)',
            border: '1px solid var(--codex-gold, #a67c2a)',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          <span aria-hidden="true">▶</span>
          Launch interactive simulation
        </button>
      </div>

      {simOpen && (
        <ProjectSimulation project={p} onClose={closeSim} />
      )}

      <header>
        <p className={`text-xs uppercase tracking-[0.2em] ${muted}`}>
          Project case study · {p.sector}
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-cinzel)] text-3xl">
          {p.name}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-sm border px-2 py-0.5 text-xs uppercase tracking-wide ${STATUS_BADGE[p.status]}`}
          >
            {STATUS_LABEL[p.status]}
          </span>
          {dept ? (
            <Link
              href={bodyHref(p.leadDepartmentBodyId!)}
              className="text-xs underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
            >
              {dept}
            </Link>
          ) : null}
          {agency ? (
            <Link
              href={bodyHref(p.leadAgencyBodyId!)}
              className="text-xs underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
            >
              {agency}
            </Link>
          ) : null}
        </div>
        <p className="mt-4 text-base italic leading-relaxed">{p.tagline}</p>
        <p className="mt-3 text-sm leading-relaxed">{p.summary}</p>
      </header>

      {(p.cost || p.schedule) && (
        <Section title="Headline figures">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {p.cost ? (
              <div className={card}>
                <p className={`${heading} ${muted}`}>Cost</p>
                <p className="mt-1 text-xl font-semibold">
                  {p.cost.lowEuros !== undefined && p.cost.highEuros !== undefined
                    ? `${euro(p.cost.lowEuros)} – ${euro(p.cost.highEuros)}`
                    : euro(p.cost.centralEuros)}
                </p>
                {p.cost.priceBaseYear ? (
                  <p className={`mt-1 text-xs ${muted}`}>
                    Price base {p.cost.priceBaseYear}
                  </p>
                ) : null}
                <SourceCitations sources={p.cost.sources} heading="Cost sources" />
              </div>
            ) : null}
            {p.schedule ? (
              <div className={card}>
                <p className={`${heading} ${muted}`}>Schedule</p>
                <p className="mt-1 text-xl font-semibold">
                  Target opening{" "}
                  {p.schedule.projectedOpeningYear ?? "—"}
                </p>
                {p.schedule.delayRiskYearsLow !== undefined ? (
                  <p className={`mt-1 text-xs ${muted}`}>
                    Delay risk {p.schedule.delayRiskYearsLow}
                    {p.schedule.delayRiskYearsHigh !== undefined
                      ? `–${p.schedule.delayRiskYearsHigh}`
                      : ""}{" "}
                    yr
                    {p.schedule.delayRationale
                      ? ` · ${p.schedule.delayRationale}`
                      : ""}
                  </p>
                ) : null}
                <SourceCitations sources={p.schedule.sources} heading="Schedule sources" />
              </div>
            ) : null}
          </div>
        </Section>
      )}

      {ministers.length > 0 ? (
        <Section title="Politically responsible">
          <div className="flex flex-wrap gap-2">
            {ministers.map((m) => (
              <Link
                key={m.id}
                href={officeholderHref(m.id)}
                className="inline-flex items-center rounded-sm border border-[var(--codex-border)] bg-[var(--codex-paper)]/60 px-2 py-1 text-sm hover:border-[var(--codex-gold)]"
              >
                {m.fullName}
              </Link>
            ))}
          </div>
        </Section>
      ) : null}

      {p.history.length > 0 ? (
        <Section title="Timeline" count={p.history.length}>
          <div className="space-y-3">
            {p.history.map((m) => (
              <MilestoneCard key={m.id} m={m} />
            ))}
          </div>
        </Section>
      ) : null}

      {p.alignments.length > 0 ? (
        <Section title="Alignments" count={p.alignments.length}>
          <div className="space-y-3">
            {p.alignments.map((a) => (
              <AlignmentCard key={a.id} a={a} />
            ))}
          </div>
        </Section>
      ) : null}

      {p.impacts.length > 0 ? (
        <Section title="Impacts" count={p.impacts.length}>
          <div className="space-y-3">
            {p.impacts.map((i) => (
              <ImpactCard key={i.id} i={i} />
            ))}
          </div>
        </Section>
      ) : null}

      {p.obligations.length > 0 ? (
        <Section title="Legal obligations" count={p.obligations.length}>
          <div className="space-y-3">
            {p.obligations.map((o) => (
              <ObligationCard key={o.id} o={o} />
            ))}
          </div>
        </Section>
      ) : null}

      {p.relatedCommitments.length > 0 ? (
        <Section title="Related government commitments" count={p.relatedCommitments.length}>
          <ul className="space-y-3">
            {p.relatedCommitments.map((r) => (
              <RelatedCommitmentRow key={r.commitmentId} r={r} />
            ))}
          </ul>
        </Section>
      ) : null}

      {p.citizenObjections.length > 0 ? (
        <Section title="Citizen objections" count={p.citizenObjections.length}>
          <div className="space-y-3">
            {p.citizenObjections.map((o) => (
              <ObjectionCard key={o.id} o={o} />
            ))}
          </div>
        </Section>
      ) : null}

      {p.comparableProjects.length > 0 ? (
        <Section title="Comparable projects" count={p.comparableProjects.length}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {p.comparableProjects.map((c) => (
              <ComparableCard key={c.id} c={c} />
            ))}
          </div>
        </Section>
      ) : null}

      {p.sources.length > 0 ? (
        <Section title="Project sources">
          <SourceCitations sources={p.sources} heading="Primary sources" />
        </Section>
      ) : null}

      <footer
        className={`mt-12 border-t border-[var(--codex-border)] pt-3 text-xs ${muted}`}
      >
        Last reviewed {p.asOf} · methodology {p.methodologyVersion}
      </footer>
    </div>
  );
}
