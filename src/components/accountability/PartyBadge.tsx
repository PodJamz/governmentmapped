import type { Party } from "@/types/accountability";

type Props = {
  /** Party to render, or undefined for an independent / unattributed entity. */
  party: Party | undefined;
  /** Smaller variant for inline use in dense lists. */
  small?: boolean;
};

/** A coloured chip showing a party (or "Independent") using `Party.colour`. */
export function PartyBadge({ party, small }: Props) {
  const colour = party?.colour ?? "#8a8378";
  const label = party ? party.abbreviation : "IND";
  const title = party ? party.name : "Independent / unattributed";
  return (
    <span
      title={title}
      className={
        "inline-flex items-center gap-1.5 rounded-sm border font-[family-name:var(--font-cinzel)] font-semibold uppercase tracking-[0.1em] " +
        (small ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]")
      }
      style={{
        borderColor: colour + "66",
        backgroundColor: colour + "22",
        color: "var(--codex-ink)",
      }}
    >
      <span
        aria-hidden="true"
        className="inline-block size-2 shrink-0 rounded-full"
        style={{ backgroundColor: colour }}
      />
      {label}
    </span>
  );
}
