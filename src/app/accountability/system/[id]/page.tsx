import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SourceCitations } from "@/components/SourceCitations";
import { EntityPage, Section } from "@/components/accountability/entity/EntityPage";
import { JsonLd } from "@/components/accountability/entity/JsonLd";
import {
  EDGE_TYPE_LABEL,
  EdgeCard,
  KIND_LABEL,
  refDisplayName,
  refHref,
} from "@/components/accountability/EdgesPanel";
import { getEdgeById } from "@/lib/edge-traversal";
import { getSystem, systems } from "@/lib/systems-data";
import { MEADOWS_LEVER_NAME } from "@/lib/meadows";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return systems.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const s = getSystem(id);
  return { title: s ? `${s.title} - System` : "System" };
}

const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

/** In-page anchor id for a step. */
function stepAnchor(stepId: string): string {
  return `step-${stepId}`;
}

export default async function SystemPage({ params }: { params: Params }) {
  const { id } = await params;
  const system = getSystem(id);
  if (!system) notFound();

  const orderedSteps = [...system.steps].sort((a, b) => a.order - b.order);
  const usedEdges = system.edgesUsed
    .map((eid) => getEdgeById(eid))
    .filter((e): e is NonNullable<ReturnType<typeof getEdgeById>> => e !== undefined);

  return (
    <EntityPage
      kicker="System map"
      title={system.title}
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Systems", href: "/accountability/" },
        { label: system.title },
      ]}
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: system.title,
          description: system.description,
          identifier: system.id,
          citation: system.sources.map((s) => s.url),
        }}
      />

      <div className="space-y-4">
        <Section label="Overview" framed>
          <p className="leading-relaxed text-[var(--codex-ink)]">{system.description}</p>
        </Section>

        <Section label={`Steps (${orderedSteps.length})`} framed={false}>
          <ol className="space-y-3">
            {orderedSteps.map((step) => (
              <li
                key={step.id}
                id={stepAnchor(step.id)}
                className="codex-frame rounded-none p-4 scroll-mt-20"
              >
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-[family-name:var(--font-cinzel)] text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)]">
                    Step {step.order}
                    {step.id === system.firstStepId ? " · entry point" : ""}
                  </span>
                </div>
                <h3 className="mt-1 font-[family-name:var(--font-cormorant)] text-lg font-semibold text-[var(--codex-ink)]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--codex-ink)]">
                  {step.description}
                </p>

                {step.actorRefs.length > 0 && (
                  <div className="mt-3">
                    <p className="font-[family-name:var(--font-cinzel)] text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)]">
                      Actors
                    </p>
                    <ul className="mt-1 flex flex-wrap gap-2 text-sm">
                      {step.actorRefs.map((actor, i) => {
                        const name = refDisplayName(actor);
                        const href = refHref(actor);
                        return (
                          <li
                            key={`${step.id}-actor-${i}`}
                            className="flex items-center gap-1.5 rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-2 py-1"
                          >
                            {href ? (
                              <Link href={href} className={link}>
                                {name}
                              </Link>
                            ) : (
                              <span className="text-[var(--codex-ink)]">{name}</span>
                            )}
                            <span className="rounded-sm border border-[var(--codex-border)] px-1 py-0.5 text-[10px] text-[var(--codex-ink-muted)]">
                              {KIND_LABEL[actor.kind]}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                <dl className="mt-3 grid gap-1 text-[13px]">
                  {step.timeframe && (
                    <div className="flex flex-wrap gap-x-2">
                      <dt className="font-[family-name:var(--font-cinzel)] text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)]">
                        Timeframe
                      </dt>
                      <dd className="text-[var(--codex-ink)]">{step.timeframe}</dd>
                    </div>
                  )}
                  {step.meadowsLevel !== undefined && (
                    <div className="flex flex-wrap gap-x-2">
                      <dt className="font-[family-name:var(--font-cinzel)] text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)]">
                        Leverage
                      </dt>
                      <dd className="text-[var(--codex-ink)]">
                        Meadows {step.meadowsLevel}: {MEADOWS_LEVER_NAME[step.meadowsLevel]}
                        {step.meadowsNote ? ` - ${step.meadowsNote}` : ""}
                      </dd>
                    </div>
                  )}
                </dl>

                {step.outcomes.length > 0 && (
                  <div className="mt-3">
                    <p className="font-[family-name:var(--font-cinzel)] text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)]">
                      Outcomes
                    </p>
                    <ul className="mt-1 space-y-1 text-sm">
                      {step.outcomes.map((o) => (
                        <li key={o.id} className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-[var(--codex-ink)]">{o.outcome}</span>
                          {o.nextStepId && (
                            <a href={`#${stepAnchor(o.nextStepId)}`} className={`${link} text-[12px]`}>
                              go to next step
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {step.sources.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-[11px]">
                    {step.sources.map((s, i) => (
                      <li key={`${step.id}-src-${i}`}>
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noreferrer"
                          className={link}
                          title={`${s.title} (${s.publisher})`}
                        >
                          [source]
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </Section>

        {system.meadowsLeveragePoints.length > 0 && (
          <Section
            label={`Leverage points (${system.meadowsLeveragePoints.length})`}
            framed={false}
          >
            <p className="mb-2 text-[12px] text-[var(--codex-ink-muted)]">
              Candidate levers for a human to interrogate, decomposed from the steps above. Not a recommendation.
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {system.meadowsLeveragePoints.map((lp, i) => (
                <li
                  key={`lp-${i}`}
                  className="rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-3 py-2.5"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-[family-name:var(--font-cinzel)] text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)]">
                      Meadows {lp.level}: {MEADOWS_LEVER_NAME[lp.level]}
                    </span>
                  </div>
                  <div className="mt-1">
                    <a href={`#${stepAnchor(lp.stepId)}`} className={`${link} text-sm font-semibold`}>
                      {orderedSteps.find((s) => s.id === lp.stepId)?.title ?? lp.stepId}
                    </a>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-snug text-[var(--codex-ink)]">{lp.rationale}</p>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {usedEdges.length > 0 && (
          <Section label={`Edges used (${usedEdges.length})`} framed={false}>
            <p className="mb-2 text-[12px] text-[var(--codex-ink-muted)]">
              Typed relationships from the edge layer that this system relies on. Each links to both endpoints.
            </p>
            <ul className="space-y-2">
              {usedEdges.map((e) => (
                <EdgeCard
                  key={e.id}
                  edge={e}
                  nodeRef={e.from}
                  direction="outgoing"
                />
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-[var(--codex-ink-muted)]">
              Edge types used: {Array.from(new Set(usedEdges.map((e) => EDGE_TYPE_LABEL[e.type]))).join(", ")}.
            </p>
          </Section>
        )}

        <Section label="Sources" framed>
          {system.sources.length > 0 ? (
            <SourceCitations sources={system.sources} />
          ) : (
            <p className="text-sm text-[var(--codex-ink-muted)]">No sources recorded.</p>
          )}
        </Section>
      </div>
    </EntityPage>
  );
}
