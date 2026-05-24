'use client';

/**
 * LedgerCard — Wave B3 simulation panel
 *
 * A fixed, collapsible panel that surfaces live project details alongside the
 * simulation UI: headline cost, schedule, currently-active milestone, impact
 * summary, and EU/statutory obligation count.
 *
 * Styling follows the codex design system (parchment palette, Cinzel + Cormorant
 * typography). All collapse animations are bypassed when the user has requested
 * reduced motion.
 */

import { useState, useId } from 'react';
import type { Project, ProjectMilestone, ProjectImpact, ProjectCost, ProjectSchedule } from '@/types/projects';
import { useReducedMotion } from '@/hooks/simulation/useReducedMotion';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface LedgerCardProps {
  project: Project;
  /** id of the milestone currently playing / selected in the simulation */
  activeMilestoneId?: string;
  className?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Format a euro figure into a compact string, e.g. "€3.2bn" or "€450m". */
function formatEuros(euros: number): string {
  if (euros >= 1e9) {
    const bn = euros / 1e9;
    return `€${bn % 1 === 0 ? bn.toFixed(0) : bn.toFixed(1)}bn`;
  }
  if (euros >= 1e6) {
    const m = euros / 1e6;
    return `€${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}m`;
  }
  return `€${euros.toLocaleString('en-IE')}`;
}

/** Derive a display string for the cost envelope. */
function costLabel(cost: ProjectCost): string {
  if (cost.centralEuros != null) return formatEuros(cost.centralEuros);
  if (cost.lowEuros != null && cost.highEuros != null) {
    return `${formatEuros(cost.lowEuros)} – ${formatEuros(cost.highEuros)}`;
  }
  if (cost.lowEuros != null) return `from ${formatEuros(cost.lowEuros)}`;
  if (cost.highEuros != null) return `up to ${formatEuros(cost.highEuros)}`;
  return '—';
}

/** Derive a display string for the schedule. */
function scheduleLabel(schedule: ProjectSchedule): string {
  if (!schedule.projectedOpeningYear) return '';
  let label = `Opens ${schedule.projectedOpeningYear}`;
  if (
    schedule.delayRiskYearsLow != null &&
    schedule.delayRiskYearsHigh != null
  ) {
    label += ` (+${schedule.delayRiskYearsLow}–${schedule.delayRiskYearsHigh} yr delay risk)`;
  } else if (schedule.delayRiskYearsLow != null) {
    label += ` (+${schedule.delayRiskYearsLow} yr delay risk)`;
  }
  return label;
}

// ---------------------------------------------------------------------------
// Status badge
// ---------------------------------------------------------------------------

type StatusColour = { bg: string; color: string };

const STATUS_COLOURS: Record<string, StatusColour> = {
  announced:    { bg: '#f5e6c0', color: 'var(--codex-ink)' },
  reannounced:  { bg: '#f5e6c0', color: 'var(--codex-ink)' },
  consultation: { bg: '#d4edda', color: '#155724' },
  design:       { bg: '#cce5ff', color: '#004085' },
  planning:     { bg: '#cce5ff', color: '#004085' },
  construction: { bg: '#fff3cd', color: '#856404' },
  stalled:      { bg: '#f8d7da', color: 'var(--codex-crimson)' },
  abandoned:    { bg: '#f8d7da', color: 'var(--codex-crimson)' },
  delivered:    { bg: '#d4edda', color: '#155724' },
};

function StatusBadge({ status }: { status: string }) {
  const colours = STATUS_COLOURS[status] ?? { bg: '#f5e6c0', color: 'var(--codex-ink)' };
  return (
    <span
      style={{
        borderRadius: '3px',
        fontSize: '0.62rem',
        padding: '2px 6px',
        fontFamily: 'var(--font-cinzel)',
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
        backgroundColor: colours.bg,
        color: colours.color,
        flexShrink: 0,
      }}
    >
      {status}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Severity badge
// ---------------------------------------------------------------------------

const SEVERITY_COLOURS: Record<string, string> = {
  minor:    'var(--codex-ink-muted)',
  moderate: '#c8860a',
  major:    '#c85a0a',
  severe:   'var(--codex-crimson)',
};

function SeverityBadge({ severity }: { severity: ProjectImpact['severity'] }) {
  return (
    <span
      style={{
        borderRadius: '3px',
        fontSize: '0.58rem',
        padding: '2px 5px',
        fontFamily: 'var(--font-cinzel)',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        border: `1px solid ${SEVERITY_COLOURS[severity] ?? 'var(--codex-ink-muted)'}`,
        color: SEVERITY_COLOURS[severity] ?? 'var(--codex-ink-muted)',
        flexShrink: 0,
      }}
    >
      {severity}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Hairline divider
// ---------------------------------------------------------------------------

function Divider() {
  return (
    <div
      style={{
        borderTop: '1px solid var(--codex-border)',
        margin: 0,
      }}
      role="separator"
    />
  );
}

// ---------------------------------------------------------------------------
// Section heading style helper
// ---------------------------------------------------------------------------

const SECTION_LABEL_STYLE: React.CSSProperties = {
  fontFamily: 'var(--font-cinzel)',
  fontSize: '0.72rem',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.1em',
  color: 'var(--codex-gold)',
  margin: 0,
};

const BODY_STYLE: React.CSSProperties = {
  fontFamily: 'var(--font-cormorant)',
  fontSize: '0.82rem',
  color: 'var(--codex-ink)',
  margin: 0,
};

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function LedgerCard({ project, activeMilestoneId, className }: LedgerCardProps) {
  const [panelOpen, setPanelOpen] = useState(true);
  const [impactsOpen, setImpactsOpen] = useState(false);
  const [showAllImpacts, setShowAllImpacts] = useState(false);

  const reducedMotion = useReducedMotion();

  const bodyId = useId();
  const impactsBodyId = useId();

  // Sanitise IDs — useId returns strings like ":r0:" which are valid for aria
  const safeBodyId = `ledger-card-body-${bodyId.replace(/:/g, '')}`;
  const safeImpactsBodyId = `ledger-impacts-${impactsBodyId.replace(/:/g, '')}`;

  const activeMilestone: ProjectMilestone | undefined =
    activeMilestoneId
      ? project.history.find((m) => m.id === activeMilestoneId)
      : undefined;

  const hasCostOrSchedule = !!(project.cost ?? project.schedule);
  const hasImpacts = project.impacts && project.impacts.length > 0;
  const hasObligations = project.obligations && project.obligations.length > 0;

  const IMPACTS_PREVIEW = 3;
  const visibleImpacts =
    showAllImpacts
      ? project.impacts
      : project.impacts.slice(0, IMPACTS_PREVIEW);

  // Transition style (bypassed for reduced-motion users)
  const collapseTransition = reducedMotion
    ? undefined
    : '0.18s ease';

  return (
    <div
      className={className}
      style={{
        position: 'fixed',
        top: '4.5rem',
        right: '1rem',
        zIndex: 38,
        width: 'min(340px, calc(100vw - 2rem))',
        backgroundColor: 'var(--codex-parchment)',
        border: '1px solid var(--codex-gold)',
        borderRadius: '6px',
        boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
        overflow: 'hidden',
      }}
      role="region"
      aria-label="Project ledger"
    >
      {/* ------------------------------------------------------------------ */}
      {/* Header row                                                          */}
      {/* ------------------------------------------------------------------ */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.5rem 0.75rem',
          borderBottom: '1px solid var(--codex-border)',
          cursor: 'pointer',
          userSelect: 'none',
        }}
        onClick={() => setPanelOpen((o) => !o)}
      >
        <span
          style={{
            flex: 1,
            fontFamily: 'var(--font-cinzel)',
            fontSize: '0.72rem',
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            color: 'var(--codex-gold)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={project.name}
        >
          {project.name}
        </span>

        <StatusBadge status={project.status} />

        <button
          type="button"
          aria-expanded={panelOpen}
          aria-controls={safeBodyId}
          aria-label={panelOpen ? 'Collapse ledger panel' : 'Expand ledger panel'}
          onClick={(e) => {
            e.stopPropagation();
            setPanelOpen((o) => !o);
          }}
          style={{
            background: 'none',
            border: 'none',
            padding: '0 0.2rem',
            cursor: 'pointer',
            color: 'var(--codex-gold)',
            fontSize: '0.75rem',
            lineHeight: 1,
            transition: collapseTransition ? `transform ${collapseTransition}` : undefined,
            transform: panelOpen ? 'rotate(0deg)' : 'rotate(-180deg)',
            flexShrink: 0,
          }}
        >
          ▼
        </button>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Collapsible body                                                    */}
      {/* ------------------------------------------------------------------ */}
      <div
        id={safeBodyId}
        style={{
          overflow: 'hidden',
          maxHeight: panelOpen ? '1200px' : '0',
          transition: collapseTransition ? `max-height ${collapseTransition}` : undefined,
        }}
      >
        {/* ---------------------------------------------------------------- */}
        {/* Cost & schedule                                                   */}
        {/* ---------------------------------------------------------------- */}
        {hasCostOrSchedule && (
          <>
            <div style={{ padding: '0.5rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {project.cost && (
                <div>
                  <p style={SECTION_LABEL_STYLE}>Cost</p>
                  <p style={{ ...BODY_STYLE, fontWeight: 600, fontSize: '0.9rem', marginTop: '0.15rem' }}>
                    {costLabel(project.cost)}
                    {project.cost.priceBaseYear && (
                      <span style={{ fontSize: '0.72rem', fontWeight: 400, color: 'var(--codex-ink-muted)', marginLeft: '0.35rem' }}>
                        ({project.cost.priceBaseYear} prices)
                      </span>
                    )}
                  </p>
                  {project.cost.sources.length > 0 && (
                    <p style={{ fontFamily: 'var(--font-cormorant)', fontSize: '0.72rem', fontStyle: 'italic', color: 'var(--codex-ink-muted)', marginTop: '0.1rem' }}>
                      {project.cost.sources.map((s) => s.publisher).filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
              )}

              {project.schedule && scheduleLabel(project.schedule) && (
                <div>
                  <p style={SECTION_LABEL_STYLE}>Schedule</p>
                  <p style={{ ...BODY_STYLE, marginTop: '0.15rem' }}>
                    {scheduleLabel(project.schedule)}
                  </p>
                  {project.schedule.sources.length > 0 && (
                    <p style={{ fontFamily: 'var(--font-cormorant)', fontSize: '0.72rem', fontStyle: 'italic', color: 'var(--codex-ink-muted)', marginTop: '0.1rem' }}>
                      {project.schedule.sources.map((s) => s.publisher).filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
              )}
            </div>
            {(activeMilestone || hasImpacts || hasObligations) && <Divider />}
          </>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* Active milestone                                                  */}
        {/* ---------------------------------------------------------------- */}
        {activeMilestone && (
          <>
            <div style={{ padding: '0.5rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <p style={SECTION_LABEL_STYLE}>Active milestone</p>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontFamily: 'var(--font-cinzel)',
                    fontSize: '0.72rem',
                    fontVariant: 'small-caps',
                    fontWeight: 700,
                    color: 'var(--codex-ink)',
                  }}
                >
                  {activeMilestone.date}
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-cinzel)',
                    fontSize: '0.78rem',
                    color: 'var(--codex-ink)',
                  }}
                >
                  {activeMilestone.title}
                </span>
              </div>

              <p
                style={{
                  fontFamily: 'var(--font-cormorant)',
                  fontSize: '0.85rem',
                  lineHeight: 1.5,
                  color: 'var(--codex-ink)',
                  margin: '0.1rem 0 0',
                }}
              >
                {activeMilestone.summary}
              </p>

              {/* Kind badge */}
              <span
                style={{
                  alignSelf: 'flex-start',
                  borderRadius: '3px',
                  fontSize: '0.58rem',
                  padding: '2px 5px',
                  fontFamily: 'var(--font-cinzel)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  backgroundColor: 'var(--codex-parchment-mid, #dccfaf)',
                  color: 'var(--codex-ink-muted)',
                  border: '1px solid var(--codex-border)',
                  marginTop: '0.2rem',
                }}
              >
                {activeMilestone.kind}
              </span>

              {/* Source links */}
              {activeMilestone.sources.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.15rem' }}>
                  {activeMilestone.sources.map((src, i) => (
                    src.url ? (
                      <a
                        key={`${src.url}-${i}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          fontFamily: 'var(--font-cormorant)',
                          fontSize: '0.72rem',
                          color: 'var(--codex-ink-muted)',
                          textDecoration: 'underline',
                          textDecorationColor: 'var(--codex-border)',
                        }}
                      >
                        {src.publisher || src.title}
                      </a>
                    ) : (
                      <span
                        key={`${src.title}-${i}`}
                        style={{
                          fontFamily: 'var(--font-cormorant)',
                          fontSize: '0.72rem',
                          color: 'var(--codex-ink-muted)',
                        }}
                      >
                        {src.publisher || src.title}
                      </span>
                    )
                  ))}
                </div>
              )}
            </div>
            {(hasImpacts || hasObligations) && <Divider />}
          </>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* Impacts summary (collapsible sub-section)                         */}
        {/* ---------------------------------------------------------------- */}
        {hasImpacts && (
          <>
            <div style={{ padding: '0.5rem 0.75rem' }}>
              {/* Toggle button */}
              <button
                type="button"
                aria-expanded={impactsOpen}
                aria-controls={safeImpactsBodyId}
                onClick={() => setImpactsOpen((o) => !o)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  width: '100%',
                }}
              >
                <span style={SECTION_LABEL_STYLE}>
                  {project.impacts.length} {project.impacts.length === 1 ? 'impact' : 'impacts'}
                </span>
                <span
                  style={{
                    color: 'var(--codex-gold)',
                    fontSize: '0.65rem',
                    marginLeft: 'auto',
                    transition: collapseTransition ? `transform ${collapseTransition}` : undefined,
                    transform: impactsOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                  }}
                >
                  ▼
                </span>
              </button>

              {/* Impact list */}
              <div
                id={safeImpactsBodyId}
                style={{
                  overflow: 'hidden',
                  maxHeight: impactsOpen ? '800px' : '0',
                  transition: collapseTransition ? `max-height ${collapseTransition}` : undefined,
                }}
              >
                <div style={{ paddingTop: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {visibleImpacts.map((impact) => (
                    <div key={impact.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <SeverityBadge severity={impact.severity} />
                        <span
                          style={{
                            fontFamily: 'var(--font-cinzel)',
                            fontSize: '0.72rem',
                            color: 'var(--codex-ink)',
                          }}
                        >
                          {impact.title}
                        </span>
                      </div>
                      <p
                        style={{
                          fontFamily: 'var(--font-cormorant)',
                          fontSize: '0.8rem',
                          color: 'var(--codex-ink-muted)',
                          margin: 0,
                          lineHeight: 1.45,
                        }}
                      >
                        {impact.description}
                      </p>
                    </div>
                  ))}

                  {/* Show all link */}
                  {!showAllImpacts && project.impacts.length > IMPACTS_PREVIEW && (
                    <button
                      type="button"
                      onClick={() => setShowAllImpacts(true)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: '0.1rem 0',
                        cursor: 'pointer',
                        fontFamily: 'var(--font-cormorant)',
                        fontSize: '0.78rem',
                        color: 'var(--codex-gold)',
                        textDecoration: 'underline',
                        textAlign: 'left',
                      }}
                    >
                      Show all {project.impacts.length} impacts
                    </button>
                  )}
                </div>
              </div>
            </div>
            {hasObligations && <Divider />}
          </>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* Obligations count                                                 */}
        {/* ---------------------------------------------------------------- */}
        {hasObligations && (
          <div style={{ padding: '0.5rem 0.75rem' }}>
            <p style={{ ...BODY_STYLE, color: 'var(--codex-ink-muted)', fontSize: '0.78rem' }}>
              <span style={{ fontFamily: 'var(--font-cinzel)', fontSize: '0.72rem', color: 'var(--codex-gold)', marginRight: '0.4rem' }}>
                {project.obligations.length}
              </span>
              EU/statutory {project.obligations.length === 1 ? 'obligation' : 'obligations'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
