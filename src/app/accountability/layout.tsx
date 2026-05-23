import type { ReactNode } from "react";
import { AccountabilitySidebar, type SidebarKind } from "@/components/accountability/AccountabilitySidebar";
import {
  bills,
  claims,
  commitments,
  divisions,
  LINKED_BODY_IDS,
  mandates,
  officeholders,
  parties,
} from "@/lib/accountability-data";
import { systems } from "@/lib/systems-data";
import {
  billHref,
  bodyHref,
  divisionHref,
  mandateHref,
  officeholderHref,
  partyHref,
} from "@/lib/accountability-routes";

// Representative first ids for kinds that don't have a list index route; the
// dashboard tabs cover the rest via #tab hash anchors that AccountabilitySurface
// already understands through its useState. For kinds with no detail-index, we
// hash-link into the dashboard tab system on /accountability/.
function firstId<T extends { id: string }>(list: T[]): string | null {
  return list[0]?.id ?? null;
}

const SIDEBAR_KINDS: SidebarKind[] = [
  {
    label: "Bills",
    count: bills.length,
    // No bills index route; deep-link representative bill (or fall back to dashboard tab).
    href: firstId(bills) ? billHref(firstId(bills)!) : "/accountability/?tab=commitments",
  },
  {
    label: "Bodies",
    count: LINKED_BODY_IDS.length,
    href: bodyHref(LINKED_BODY_IDS[0] ?? "department-of-the-taoiseach"),
  },
  {
    label: "Officeholders",
    count: officeholders.length,
    href: firstId(officeholders) ? officeholderHref(firstId(officeholders)!) : "/accountability/?tab=officeholders",
  },
  {
    label: "Parties",
    count: parties.length,
    href: firstId(parties) ? partyHref(firstId(parties)!) : "/accountability/",
  },
  {
    label: "Mandates",
    count: mandates.length,
    href: firstId(mandates) ? mandateHref(firstId(mandates)!) : "/accountability/",
  },
  {
    label: "Commitments",
    count: commitments.length,
    href: "/accountability/?tab=commitments",
  },
  {
    label: "Divisions",
    count: divisions.length,
    href: firstId(divisions) ? divisionHref(firstId(divisions)!) : "/accountability/",
  },
  {
    label: "Systems",
    count: systems.length,
    href: systems[0] ? `/accountability/system/${systems[0].id}/` : "/accountability/",
  },
  {
    label: "Claims",
    count: claims.length,
    href: "/accountability/fiscal-model/",
  },
];

export default function AccountabilityLayout({ children }: { children: ReactNode }) {
  return (
    <div className="codex-page codex-page--ink min-h-dvh">
      <div className="mx-auto max-w-7xl gap-6 px-4 py-6 md:grid md:grid-cols-[260px_minmax(0,1fr)] md:px-8 md:py-8">
        <AccountabilitySidebar kinds={SIDEBAR_KINDS} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
