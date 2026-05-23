/**
 * Structured report type returned by the /api/ask endpoint. The renderer at
 * /ask consumes a `Report` and produces the parchment-styled output: a headline
 * summary, ordered entity sections, and a sources box. Every factual section
 * must be backed by at least one entry in `Report.sources`; the matcher
 * pipeline runs the in-file validator below before returning a report.
 */
import type { EntityRef } from "@/types/accountability";

/** A simple labelled value row inside a section. */
export type ReportRow = {
  /** Label rendered on the left. */
  label: string;
  /** Value rendered on the right. */
  value: string;
  /** Optional link target for the value (entity route or external source). */
  href?: string;
};

/** One named section of a report. */
export type ReportSection = {
  /** Section heading. */
  title: string;
  /** Optional one-paragraph description rendered under the heading. */
  description?: string;
  /** Entity references rendered as clickable chips linking to detail pages. */
  entities?: EntityRef[];
  /** Labelled-value rows rendered below the entity chips. */
  rows?: ReportRow[];
  /**
   * Whether the section renders inside a collapsible disclosure. Defaults to
   * true when `entities` has more than eight members.
   */
  collapsible?: boolean;
};

/** One source URL cited somewhere in the report. */
export type ReportSourceRef = {
  /** Canonical source URL. */
  url: string;
  /** Short human-readable title, where known. */
  title?: string;
  /** Publisher of the source, where known. */
  publisher?: string;
};

/** The structured report a matcher (or the fallback) returns. */
export type Report = {
  /** Headline paragraph rendered above every section. */
  summary: string;
  /** Ordered list of sections. May be empty for fallback reports. */
  sections: ReportSection[];
  /** Every dataset URL cited by the sections above. */
  sources: ReportSourceRef[];
  /** Which matcher produced this report. Never user-visible. */
  intent?: string;
  /**
   * True when the report came from the language-model fallback rather than a
   * rule-based matcher. The UI uses this only to decide whether to skip the
   * sections box; styling stays identical.
   */
  fallback?: boolean;
};

/**
 * Defensive citation gate. Any report with at least one section must also
 * surface at least one source URL; otherwise the renderer would show a claim
 * with no provenance, breaking the repo's first non-negotiable. The validator
 * never throws: it appends a "Verification gap" section so the user sees the
 * exact failure mode instead of an opaque error.
 */
export function ensureCited(report: Report): Report {
  if (report.sections.length > 0 && report.sources.length === 0) {
    return {
      ...report,
      sections: [
        ...report.sections,
        {
          title: "Verification gap",
          description:
            "This report references records but no source URL was attached. Open the linked entity pages to verify each claim against its dataset record.",
        },
      ],
    };
  }
  return report;
}

/**
 * Deduplicate a list of source refs by URL, preserving first-seen ordering.
 * Used by every matcher when stitching sources together from many records.
 */
export function dedupeSources(input: ReportSourceRef[]): ReportSourceRef[] {
  const seen = new Set<string>();
  const out: ReportSourceRef[] = [];
  for (const s of input) {
    if (!s.url || seen.has(s.url)) continue;
    seen.add(s.url);
    out.push(s);
  }
  return out;
}
