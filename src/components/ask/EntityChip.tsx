/**
 * Small chip rendering one clickable entity reference. Resolves the display
 * name through the relevant lookup helper. Falls back to the raw id when the
 * entity is absent from the dataset (defensive: should not happen).
 */
import Link from "next/link";
import {
  getBill,
  getBodyName,
  getCommitment,
  getDivision,
  getMandate,
  getOfficeholder,
  getParty,
} from "@/lib/accountability-data";
import {
  billHref,
  bodyHref,
  commitmentHref,
  divisionHref,
  mandateHref,
  officeholderHref,
  partyHref,
} from "@/lib/accountability-routes";
import type { EntityRef } from "@/types/accountability";

function resolveLabel(ref: EntityRef): { label: string; href: string } {
  switch (ref.kind) {
    case "commitment": {
      const c = getCommitment(ref.id);
      return { label: c?.title ?? ref.id, href: commitmentHref(ref.id) };
    }
    case "officeholder": {
      const o = getOfficeholder(ref.id);
      return { label: o?.fullName ?? ref.id, href: officeholderHref(ref.id) };
    }
    case "body": {
      return { label: getBodyName(ref.id) ?? ref.id, href: bodyHref(ref.id) };
    }
    case "mandate": {
      const m = getMandate(ref.id);
      return { label: m?.title ?? ref.id, href: mandateHref(ref.id) };
    }
    case "division": {
      const d = getDivision(ref.id);
      return {
        label: d ? `${d.chamber === "dail" ? "Dáil" : "Seanad"} ${d.date}: ${d.subject}` : ref.id,
        href: divisionHref(ref.id),
      };
    }
    case "bill": {
      const b = getBill(ref.id);
      return { label: b?.title ?? ref.id, href: billHref(ref.id) };
    }
    case "party": {
      const p = getParty(ref.id);
      return { label: p?.name ?? ref.id, href: partyHref(ref.id) };
    }
  }
}

export function EntityChip({ entity }: { entity: EntityRef }) {
  const { label, href } = resolveLabel(entity);
  return (
    <Link
      href={href}
      className="codex-frame inline-flex max-w-full items-center gap-2 rounded-none border border-[var(--codex-border)] bg-[color-mix(in_srgb,var(--codex-parchment-mid)_92%,transparent)] px-2 py-1 text-[0.85rem] leading-tight text-[var(--codex-ink)] hover:border-[var(--codex-gold)] hover:text-[var(--codex-gold)]"
      style={{ fontFamily: "var(--font-eb-garamond), Georgia, serif" }}
    >
      <span className="codex-label text-[0.7rem] uppercase tracking-wider text-[var(--codex-ink-muted)]">
        {entity.kind}
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}
