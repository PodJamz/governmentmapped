/**
 * Renderer for a structured /ask Report. Matches the codex parchment styling
 * the rest of the site uses (codex-frame, codex-label, --codex-* tokens). No
 * vendor branding, no em dashes, no purple/pink/violet hues.
 */
"use client";

import { useState } from "react";
import type { Report, ReportSection } from "@/lib/ask/report";
import { MiniMarkdown } from "@/lib/mini-markdown";
import { EntityChip } from "@/components/ask/EntityChip";

/** Decide whether a section should render inside a collapsible disclosure. */
function isCollapsible(section: ReportSection): boolean {
  if (section.collapsible !== undefined) return section.collapsible;
  return (section.entities?.length ?? 0) > 8;
}

function SectionContent({ section }: { section: ReportSection }) {
  return (
    <div className="flex flex-col gap-3">
      {section.description ? (
        <p
          className="text-[0.95rem] leading-relaxed text-[var(--codex-ink)]"
          style={{ fontFamily: "var(--font-eb-garamond), Georgia, serif" }}
        >
          {section.description}
        </p>
      ) : null}
      {section.entities && section.entities.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {section.entities.map((e) => (
            <EntityChip key={`${e.kind}:${e.id}`} entity={e} />
          ))}
        </div>
      ) : null}
      {section.rows && section.rows.length > 0 ? (
        <dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-[12rem_1fr]">
          {section.rows.map((row, i) => (
            <RowEntry key={`${row.label}-${i}`} row={row} />
          ))}
        </dl>
      ) : null}
    </div>
  );
}

function RowEntry({ row }: { row: { label: string; value: string; href?: string } }) {
  const isExternal = !!row.href && /^https?:/.test(row.href);
  const valueNode = row.href ? (
    <a
      href={row.href}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noreferrer" : undefined}
      className="underline hover:text-[var(--codex-gold)]"
    >
      {row.value}
    </a>
  ) : (
    <span>{row.value}</span>
  );
  return (
    <>
      <dt className="codex-label text-[var(--codex-ink-muted)]">{row.label}</dt>
      <dd
        className="text-[0.95rem] leading-relaxed text-[var(--codex-ink)]"
        style={{ fontFamily: "var(--font-eb-garamond), Georgia, serif" }}
      >
        {valueNode}
      </dd>
    </>
  );
}

function Section({ section }: { section: ReportSection }) {
  const collapsible = isCollapsible(section);
  const [open, setOpen] = useState(false);
  return (
    <article className="codex-frame rounded-none border-l-2 border-[var(--codex-border)] p-3 md:p-4">
      {collapsible ? (
        <>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="codex-label flex w-full items-center justify-between gap-2 text-left"
            aria-expanded={open}
          >
            <span>{section.title}</span>
            <span aria-hidden="true">{open ? "Hide" : "Show"}</span>
          </button>
          {open ? (
            <div className="mt-3">
              <SectionContent section={section} />
            </div>
          ) : null}
        </>
      ) : (
        <>
          <p className="codex-label mb-3">{section.title}</p>
          <SectionContent section={section} />
        </>
      )}
    </article>
  );
}

/** The top-level renderer used by /ask. */
export function ReportView({ report }: { report: Report }) {
  return (
    <section className="flex flex-col gap-4" aria-live="polite">
      <article className="codex-frame rounded-none border-l-2 border-[var(--codex-gold)] p-3 md:p-4">
        <p className="codex-label mb-2">Answer</p>
        {report.fallback ? (
          <div
            className="text-[0.95rem] leading-relaxed text-[var(--codex-ink)]"
            style={{ fontFamily: "var(--font-eb-garamond), Georgia, serif" }}
          >
            <MiniMarkdown source={report.summary} />
          </div>
        ) : (
          <p
            className="text-[0.95rem] leading-relaxed text-[var(--codex-ink)]"
            style={{ fontFamily: "var(--font-eb-garamond), Georgia, serif" }}
          >
            {report.summary}
          </p>
        )}
      </article>

      {report.sections.map((s, i) => (
        <Section key={`${s.title}-${i}`} section={s} />
      ))}

      {report.sources.length > 0 ? (
        <aside className="codex-frame rounded-none border-l-2 border-[var(--codex-border)] p-3 md:p-4">
          <p className="codex-label mb-2">Sources</p>
          <ul className="flex flex-col gap-1">
            {report.sources.map((s, i) => (
              <li key={`${s.url}-${i}`}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[0.9rem] underline hover:text-[var(--codex-gold)]"
                  style={{ fontFamily: "var(--font-eb-garamond), Georgia, serif" }}
                >
                  {s.title ?? s.url}
                </a>
                {s.publisher ? (
                  <span className="codex-footnote ml-2">{s.publisher}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </aside>
      ) : null}
    </section>
  );
}
