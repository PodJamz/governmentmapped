import type { EntityRef, ImpactEdge } from "@/types/accountability";
import {
  billHref,
  bodyHref,
  commitmentHref,
  divisionHref,
  mandateHref,
  officeholderHref,
  partyHref,
} from "@/lib/accountability-routes";
import {
  getBill,
  getBodyName,
  getCommitment,
  getDivision,
  getMandate,
  getOfficeholder,
  getParty,
} from "@/lib/accountability-data";

function nameFor(ref: EntityRef): string {
  switch (ref.kind) {
    case "bill": return getBill(ref.id)?.title ?? ref.id;
    case "body": return getBodyName(ref.id) ?? ref.id;
    case "commitment": return getCommitment(ref.id)?.title ?? ref.id;
    case "division": return getDivision(ref.id)?.subject ?? ref.id;
    case "mandate": return getMandate(ref.id)?.title ?? ref.id;
    case "officeholder": return getOfficeholder(ref.id)?.fullName ?? ref.id;
    case "party": return getParty(ref.id)?.name ?? ref.id;
  }
}

function hrefFor(ref: EntityRef): string {
  switch (ref.kind) {
    case "bill": return billHref(ref.id);
    case "body": return bodyHref(ref.id);
    case "commitment": return commitmentHref(ref.id);
    case "division": return divisionHref(ref.id);
    case "mandate": return mandateHref(ref.id);
    case "officeholder": return officeholderHref(ref.id);
    case "party": return partyHref(ref.id);
  }
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/**
 * Inline 1-hop ego graph. The summarised entity sits at the centre and each
 * direct-impact target is rendered as a ring node connected by a labelled
 * edge. Pure SVG (no client JS): every node has its own deterministic angle so
 * the layout is stable across builds. Mobile-friendly via viewBox scaling.
 */
export function EgoGraph({
  center,
  directImpact,
}: {
  center: EntityRef;
  directImpact: ImpactEdge[];
}) {
  if (directImpact.length === 0) return null;

  // Cap the ring at the first 14 targets to keep the diagram readable. The
  // SummaryPanel still surfaces the full list above; the graph is an inline
  // glance, not a replacement.
  const targets = directImpact.slice(0, 14);

  const width = 720;
  const height = 420;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.36;
  const centerName = truncate(nameFor(center), 32);

  const nodePositions = targets.map((im, i) => {
    const angle = (-Math.PI / 2) + (2 * Math.PI * i) / targets.length;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    return { im, x, y };
  });

  return (
    <section className="codex-frame rounded-none p-4">
      <p className="codex-label mb-2">Relationship map</p>
      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Relationship map for ${centerName} with ${targets.length} connected entities`}
          className="block h-auto w-full"
        >
          {nodePositions.map(({ x, y }, i) => (
            <line
              key={`edge-${i}`}
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke="var(--codex-border)"
              strokeWidth={1}
              opacity={0.7}
            />
          ))}
          {nodePositions.map(({ im, x, y }, i) => {
            const isAbove = y < cy;
            const labelY = isAbove ? y - 22 : y + 38;
            const name = truncate(nameFor(im.target), 26);
            const relation = truncate(im.relation, 30);
            const titleText = `${nameFor(im.target)} - ${im.relation}`;
            return (
              <a key={`node-${i}`} href={hrefFor(im.target)} style={{ cursor: "pointer" }}>
                <title>{titleText}</title>
                <circle
                  cx={x}
                  cy={y}
                  r={14}
                  fill="var(--codex-parchment-low)"
                  stroke="var(--codex-gold)"
                  strokeWidth={1.5}
                />
                <text
                  x={x}
                  y={y + 4}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill="var(--codex-ink)"
                >
                  {im.target.kind[0].toUpperCase()}
                </text>
                <text
                  x={x}
                  y={labelY}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--codex-ink)"
                >
                  {name}
                </text>
                <text
                  x={x}
                  y={labelY + 13}
                  textAnchor="middle"
                  fontSize={9}
                  fill="var(--codex-ink-muted)"
                >
                  {relation}
                </text>
              </a>
            );
          })}
          <circle
            cx={cx}
            cy={cy}
            r={24}
            fill="var(--codex-parchment-mid)"
            stroke="var(--codex-crimson)"
            strokeWidth={1.75}
          />
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fontSize={11}
            fontWeight={700}
            fill="var(--codex-ink)"
          >
            {center.kind[0].toUpperCase()}
          </text>
          <text
            x={cx}
            y={cy + 44}
            textAnchor="middle"
            fontSize={12}
            fontWeight={600}
            fill="var(--codex-ink)"
          >
            {centerName}
          </text>
        </svg>
      </div>
      <p className="codex-footnote mt-2">
        One-hop relationships derived from the entity records. Click any node to follow the link.
      </p>
    </section>
  );
}
