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
import type {
  Project,
  ProjectMilestone,
  ProjectImpact,
  ProjectCost,
  ProjectSchedule,
  ProjectVoteRecord,
  LegislativeChamber,
  LegislativeStage,
  VoteOutcome,
  CommercialTie,
  CommercialTieKind,
} from '@/types/projects';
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

// Section labels use ink-muted (#4a4238) — 7.27:1 on parchment — instead of
// the codex gold (#a67c2a → 2.79:1, fails WCAG AA for normal text). Visual
// hierarchy is preserved via Cinzel + uppercase + letter-spacing; the gold
// remains the accent colour for borders/dividers and focus-visible rings.
const SECTION_LABEL_STYLE: React.CSSProperties = {
  fontFamily: 'var(--font-cinzel)',
  fontSize: '0.72rem',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.1em',
  color: 'var(--codex-ink-muted)',
  margin: 0,
};

const BODY_STYLE: React.CSSProperties = {
  fontFamily: 'var(--font-cormorant)',
  fontSize: '0.82rem',
  color: 'var(--codex-ink)',
  margin: 0,
};

// ---------------------------------------------------------------------------
// Vote tally block (rendered when activeMilestone.voteRecord is present)
// ---------------------------------------------------------------------------

const CHAMBER_LABELS: Record<LegislativeChamber, string> = {
  dail: 'Dáil',
  seanad: 'Seanad',
  'joint-oireachtas-committee': 'Joint Committee',
  'european-parliament': 'European Parliament',
  cabinet: 'Cabinet',
};

const STAGE_LABELS: Record<LegislativeStage, string> = {
  'first-stage': 'First Stage',
  'second-stage': 'Second Stage',
  'committee-stage': 'Committee Stage',
  'report-stage': 'Report Stage',
  'fifth-stage': 'Fifth Stage',
  'private-members': "Private Members'",
  'money-message': 'Money Message',
  guillotine: 'Guillotine',
  other: 'Other',
};

const RESULT_LABELS: Record<VoteOutcome, string> = {
  passed: 'Passed',
  failed: 'Failed',
  withdrawn: 'Withdrawn',
  deferred: 'Deferred',
  'without-vote': 'Without vote',
};

const RESULT_COLOURS: Record<VoteOutcome, { bg: string; color: string }> = {
  passed:        { bg: '#d4edda', color: '#155724' },
  failed:        { bg: '#f8d7da', color: 'var(--codex-crimson)' },
  withdrawn:     { bg: '#ece6d6', color: 'var(--codex-ink-muted)' },
  deferred:      { bg: '#ece6d6', color: 'var(--codex-ink-muted)' },
  'without-vote':{ bg: '#ece6d6', color: 'var(--codex-ink-muted)' },
};

const VOTE_BADGE_STYLE: React.CSSProperties = {
  borderRadius: '3px',
  fontSize: '0.6rem',
  padding: '2px 6px',
  fontFamily: 'var(--font-cinzel)',
  textTransform: 'uppercase',
  letterSpacing: '0.1em',
  flexShrink: 0,
};

function VoteTally({ vote }: { vote: ProjectVoteRecord }) {
  const chamberLabel = CHAMBER_LABELS[vote.chamber] ?? vote.chamber;
  const stageLabel = vote.stage ? STAGE_LABELS[vote.stage] ?? vote.stage : undefined;
  const resultLabel = RESULT_LABELS[vote.result] ?? vote.result;
  const resultColour = RESULT_COLOURS[vote.result] ?? { bg: '#ece6d6', color: 'var(--codex-ink-muted)' };

  return (
    <div
      style={{
        marginTop: '0.5rem',
        padding: '0.55rem 0.6rem',
        border: '1px solid var(--codex-gold)',
        borderRadius: '4px',
        backgroundColor: 'rgba(245, 230, 192, 0.35)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.4rem',
      }}
    >
      {/* Header: chamber + stage + result badges */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', alignItems: 'center' }}>
        <span
          style={{
            ...VOTE_BADGE_STYLE,
            backgroundColor: 'var(--codex-parchment-mid, #dccfaf)',
            color: 'var(--codex-ink)',
            border: '1px solid var(--codex-border)',
          }}
        >
          {chamberLabel}
        </span>
        {stageLabel && (
          <span
            style={{
              ...VOTE_BADGE_STYLE,
              backgroundColor: 'transparent',
              color: 'var(--codex-ink-muted)',
              border: '1px solid var(--codex-border)',
            }}
          >
            {stageLabel}
          </span>
        )}
        <span
          style={{
            ...VOTE_BADGE_STYLE,
            backgroundColor: resultColour.bg,
            color: resultColour.color,
          }}
        >
          {resultLabel}
        </span>
      </div>

      {/* Motion */}
      <p
        style={{
          fontFamily: 'var(--font-cormorant)',
          fontStyle: 'italic',
          fontSize: '0.88rem',
          lineHeight: 1.4,
          color: 'var(--codex-ink)',
          margin: 0,
        }}
      >
        {vote.motion}
      </p>

      {/* Big tally row */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.6rem',
          alignItems: 'baseline',
          fontFamily: 'var(--font-cinzel)',
          fontVariant: 'small-caps',
          fontSize: '0.75rem',
          letterSpacing: '0.04em',
        }}
      >
        <span style={{ color: '#155724', fontWeight: 700 }}>
          TÁ {vote.taCount}
        </span>
        <span style={{ color: 'var(--codex-ink-muted)' }}>·</span>
        <span style={{ color: 'var(--codex-crimson)', fontWeight: 700 }}>
          NÍL {vote.nilCount}
        </span>
        {vote.staonCount != null && vote.staonCount > 0 && (
          <>
            <span style={{ color: 'var(--codex-ink-muted)' }}>·</span>
            <span style={{ color: 'var(--codex-ink-muted)' }}>
              STAON {vote.staonCount}
            </span>
          </>
        )}
        {vote.paireorCount != null && vote.paireorCount > 0 && (
          <>
            <span style={{ color: 'var(--codex-ink-muted)' }}>·</span>
            <span style={{ color: 'var(--codex-ink-muted)' }}>
              PAIREÁIL {vote.paireorCount}
            </span>
          </>
        )}
        {vote.absentCount != null && vote.absentCount > 0 && (
          <>
            <span style={{ color: 'var(--codex-ink-muted)' }}>·</span>
            <span style={{ color: 'var(--codex-ink-muted)' }}>
              ABSENT {vote.absentCount}
            </span>
          </>
        )}
      </div>

      {/* Party breakdown */}
      {vote.partyBreakdown && vote.partyBreakdown.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontFamily: 'var(--font-cormorant)',
              fontSize: '0.78rem',
              color: 'var(--codex-ink)',
            }}
          >
            <thead>
              <tr>
                <th
                  scope="col"
                  style={{
                    textAlign: 'left',
                    padding: '2px 6px 2px 0',
                    fontFamily: 'var(--font-cinzel)',
                    fontSize: '0.62rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    // ink-muted (7.27:1) rather than gold (2.79:1) on parchment.
                    color: 'var(--codex-ink-muted)',
                    borderBottom: '1px solid var(--codex-border)',
                  }}
                >
                  Party
                </th>
                <th
                  scope="col"
                  style={{
                    textAlign: 'right',
                    padding: '2px 6px',
                    fontFamily: 'var(--font-cinzel)',
                    fontSize: '0.62rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: '#155724',
                    borderBottom: '1px solid var(--codex-border)',
                  }}
                >
                  TÁ
                </th>
                <th
                  scope="col"
                  style={{
                    textAlign: 'right',
                    padding: '2px 6px',
                    fontFamily: 'var(--font-cinzel)',
                    fontSize: '0.62rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: 'var(--codex-crimson)',
                    borderBottom: '1px solid var(--codex-border)',
                  }}
                >
                  NÍL
                </th>
                <th
                  scope="col"
                  style={{
                    textAlign: 'right',
                    padding: '2px 6px',
                    fontFamily: 'var(--font-cinzel)',
                    fontSize: '0.62rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: 'var(--codex-ink-muted)',
                    borderBottom: '1px solid var(--codex-border)',
                  }}
                >
                  Staon
                </th>
                <th
                  scope="col"
                  style={{
                    textAlign: 'right',
                    padding: '2px 0 2px 6px',
                    fontFamily: 'var(--font-cinzel)',
                    fontSize: '0.62rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: 'var(--codex-ink-muted)',
                    borderBottom: '1px solid var(--codex-border)',
                  }}
                >
                  Absent
                </th>
              </tr>
            </thead>
            <tbody>
              {vote.partyBreakdown.map((row) => (
                <tr key={row.partyId}>
                  <td style={{ padding: '2px 6px 2px 0' }}>
                    {row.partyLabel ?? row.partyId}
                  </td>
                  <td style={{ padding: '2px 6px', textAlign: 'right', color: '#155724' }}>
                    {row.ta}
                  </td>
                  <td style={{ padding: '2px 6px', textAlign: 'right', color: 'var(--codex-crimson)' }}>
                    {row.nil}
                  </td>
                  <td style={{ padding: '2px 6px', textAlign: 'right', color: 'var(--codex-ink-muted)' }}>
                    {row.staon ?? 0}
                  </td>
                  <td style={{ padding: '2px 0 2px 6px', textAlign: 'right', color: 'var(--codex-ink-muted)' }}>
                    {row.absent ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Division link — ink text with a gold underline keeps the codex
          accent without sinking text contrast below WCAG AA. */}
      {vote.divisionUrl && (
        <a
          href={vote.divisionUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`View Oireachtas division record for: ${vote.motion} (opens in new tab)`}
          className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
          style={{
            fontFamily: 'var(--font-cormorant)',
            fontSize: '0.78rem',
            color: 'var(--codex-ink)',
            textDecoration: 'underline',
            textDecorationColor: 'var(--codex-gold)',
            textUnderlineOffset: '2px',
            alignSelf: 'flex-start',
          }}
        >
          View on Oireachtas →
        </a>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Commercial tie kind labels
// ---------------------------------------------------------------------------

const COMMERCIAL_TIE_LABELS: Record<CommercialTieKind, string> = {
  'company-presence': 'Company Presence',
  'outward-investment': 'Outward Investment',
  'supply-chain': 'Supply Chain',
  'research-partnership': 'Research Partnership',
  'trade-relationship': 'Trade Relationship',
  'procurement-contract': 'Procurement Contract',
  other: 'Other',
};

function CommercialTieRow({ tie }: { tie: CommercialTie }) {
  const valueText =
    tie.valueEuros != null
      ? `${formatEuros(tie.valueEuros)}${tie.valueAsOfYear ? ` (${tie.valueAsOfYear})` : ''}`
      : null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
        <span
          style={{
            fontFamily: 'var(--font-cinzel)',
            fontSize: '0.74rem',
            color: 'var(--codex-ink)',
          }}
        >
          {tie.name}
        </span>
        <span
          style={{
            ...VOTE_BADGE_STYLE,
            fontSize: '0.55rem',
            backgroundColor: 'transparent',
            color: 'var(--codex-ink-muted)',
            border: '1px solid var(--codex-border)',
          }}
        >
          {COMMERCIAL_TIE_LABELS[tie.kind] ?? tie.kind}
        </span>
        {valueText && (
          <span
            style={{
              fontFamily: 'var(--font-cormorant)',
              fontSize: '0.74rem',
              // ink (13.2:1) — gold (2.79:1) fails WCAG AA on parchment.
              color: 'var(--codex-ink)',
              fontWeight: 600,
              marginLeft: 'auto',
            }}
          >
            {valueText}
          </span>
        )}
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
        {tie.description}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function LedgerCard({ project, activeMilestoneId, className }: LedgerCardProps) {
  const [panelOpen, setPanelOpen] = useState(true);
  const [impactsOpen, setImpactsOpen] = useState(false);
  const [showAllImpacts, setShowAllImpacts] = useState(false);
  const [commercialOpen, setCommercialOpen] = useState(false);

  const reducedMotion = useReducedMotion();

  const bodyId = useId();
  const impactsBodyId = useId();
  const commercialBodyId = useId();

  // Sanitise IDs — useId returns strings like ":r0:" which are valid for aria
  const safeBodyId = `ledger-card-body-${bodyId.replace(/:/g, '')}`;
  const safeImpactsBodyId = `ledger-impacts-${impactsBodyId.replace(/:/g, '')}`;
  const safeCommercialBodyId = `ledger-commercial-${commercialBodyId.replace(/:/g, '')}`;

  const activeMilestone: ProjectMilestone | undefined =
    activeMilestoneId
      ? project.history.find((m) => m.id === activeMilestoneId)
      : undefined;

  const hasCostOrSchedule = !!(project.cost ?? project.schedule);
  const hasImpacts = project.impacts && project.impacts.length > 0;
  const hasObligations = project.obligations && project.obligations.length > 0;
  const hasCommercial =
    !!project.commercialNetwork && project.commercialNetwork.length > 0;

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
        // Bound the panel between the navbar and the scrubber/caption strip
        // so content past the viewport edge becomes scrollable instead of
        // being clipped. ~5.5rem reserves space for the scrubber + caption.
        bottom: '5.5rem',
        zIndex: 38,
        width: 'min(340px, calc(100vw - 2rem))',
        backgroundColor: 'var(--codex-parchment)',
        border: '1px solid var(--codex-gold)',
        borderRadius: '6px',
        boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
        display: 'flex',
        flexDirection: 'column',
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
            // ink (13.2:1) — gold (2.79:1) fails WCAG AA on parchment.
            color: 'var(--codex-ink)',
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
          className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
          style={{
            background: 'none',
            border: 'none',
            // Min 24×24 touch target (WCAG 2.5.5 AA / 2.5.8).
            minWidth: 24,
            minHeight: 24,
            padding: '0 0.2rem',
            cursor: 'pointer',
            color: 'var(--codex-ink)',
            fontSize: '0.75rem',
            lineHeight: 1,
            transition: collapseTransition ? `transform ${collapseTransition}` : undefined,
            transform: panelOpen ? 'rotate(0deg)' : 'rotate(-180deg)',
            flexShrink: 0,
          }}
        >
          <span aria-hidden="true">▼</span>
        </button>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Collapsible body — scrolls vertically when content exceeds the      */}
      {/* card's available height (set on the outer wrapper).                 */}
      {/* ------------------------------------------------------------------ */}
      <div
        id={safeBodyId}
        style={{
          flex: panelOpen ? '1 1 auto' : '0 0 0',
          overflowY: panelOpen ? 'auto' : 'hidden',
          overflowX: 'hidden',
          maxHeight: panelOpen ? 'calc(100vh - 10rem)' : '0',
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
            {(activeMilestone || hasImpacts || hasObligations || hasCommercial) && <Divider />}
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

              {/* Vote tally (when present) */}
              {activeMilestone.voteRecord && (
                <VoteTally vote={activeMilestone.voteRecord} />
              )}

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
            {(hasImpacts || hasObligations || hasCommercial) && <Divider />}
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
                className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  width: '100%',
                  minHeight: 24,
                }}
              >
                <span style={SECTION_LABEL_STYLE}>
                  {project.impacts.length} {project.impacts.length === 1 ? 'impact' : 'impacts'}
                </span>
                <span
                  aria-hidden="true"
                  style={{
                    color: 'var(--codex-ink-muted)',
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

                  {/* Show all link — ink text with gold underline (codex
                      palette intent) keeps WCAG AA contrast. */}
                  {!showAllImpacts && project.impacts.length > IMPACTS_PREVIEW && (
                    <button
                      type="button"
                      onClick={() => setShowAllImpacts(true)}
                      className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: '0.1rem 0',
                        cursor: 'pointer',
                        fontFamily: 'var(--font-cormorant)',
                        fontSize: '0.78rem',
                        color: 'var(--codex-ink)',
                        textDecoration: 'underline',
                        textDecorationColor: 'var(--codex-gold)',
                        textUnderlineOffset: '2px',
                        textAlign: 'left',
                      }}
                    >
                      Show all {project.impacts.length} impacts
                    </button>
                  )}
                </div>
              </div>
            </div>
            {(hasObligations || hasCommercial) && <Divider />}
          </>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* Obligations count                                                 */}
        {/* ---------------------------------------------------------------- */}
        {hasObligations && (
          <div style={{ padding: '0.5rem 0.75rem' }}>
            <p style={{ ...BODY_STYLE, color: 'var(--codex-ink-muted)', fontSize: '0.78rem' }}>
              <span style={{ fontFamily: 'var(--font-cinzel)', fontSize: '0.72rem', color: 'var(--codex-ink)', marginRight: '0.4rem', fontWeight: 600 }}>
                {project.obligations.length}
              </span>
              EU/statutory {project.obligations.length === 1 ? 'obligation' : 'obligations'}
            </p>
          </div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* Commercial ties (collapsible sub-section, default closed)         */}
        {/* ---------------------------------------------------------------- */}
        {hasCommercial && (
          <>
            {hasObligations && <Divider />}
            <div style={{ padding: '0.5rem 0.75rem' }}>
              <button
                type="button"
                aria-expanded={commercialOpen}
                aria-controls={safeCommercialBodyId}
                onClick={() => setCommercialOpen((o) => !o)}
                className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  width: '100%',
                  minHeight: 24,
                }}
              >
                <span style={SECTION_LABEL_STYLE}>
                  {project.commercialNetwork!.length} commercial{' '}
                  {project.commercialNetwork!.length === 1 ? 'tie' : 'ties'}
                </span>
                <span
                  aria-hidden="true"
                  style={{
                    color: 'var(--codex-ink-muted)',
                    fontSize: '0.65rem',
                    marginLeft: 'auto',
                    transition: collapseTransition ? `transform ${collapseTransition}` : undefined,
                    transform: commercialOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                  }}
                >
                  ▼
                </span>
              </button>

              <div
                id={safeCommercialBodyId}
                style={{
                  overflow: 'hidden',
                  maxHeight: commercialOpen ? '800px' : '0',
                  transition: collapseTransition ? `max-height ${collapseTransition}` : undefined,
                }}
              >
                <div style={{ paddingTop: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {project.commercialNetwork!.map((tie) => (
                    <CommercialTieRow key={tie.id} tie={tie} />
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
