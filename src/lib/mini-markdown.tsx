import React from "react";

/**
 * A deliberately small Markdown → React renderer. Supports just what
 * scoring-methodology.md uses: headings, paragraphs, fenced code blocks,
 * unordered lists, GitHub-style tables, horizontal rules and inline `code` /
 * **bold**. No dependencies; safe in static export. Not a general renderer.
 */

/** Render inline `code` and **bold** spans within a line of text. */
function inline(text: string, keyBase: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      parts.push(
        <code
          key={`${keyBase}-c${i}`}
          className="rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-1 py-0.5 font-[family-name:var(--font-jetbrains-mono)] text-[0.85em]"
        >
          {m[1]}
        </code>,
      );
    } else if (m[2] !== undefined) {
      parts.push(
        <strong key={`${keyBase}-b${i}`} className="font-semibold text-[var(--codex-ink)]">
          {m[2]}
        </strong>,
      );
    }
    last = re.lastIndex;
    i += 1;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** Split a table row `| a | b |` into trimmed cells. */
function cells(row: string): string[] {
  return row
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());
}

/** Render a Markdown string to React nodes. */
export function MiniMarkdown({ source }: { source: string }) {
  const lines = source.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    // Fenced code block.
    if (line.startsWith("```")) {
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith("```")) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={key++}
          className="my-3 overflow-x-auto rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-3 py-2 font-[family-name:var(--font-jetbrains-mono)] text-[12px] leading-relaxed"
        >
          {buf.join("\n")}
        </pre>,
      );
      continue;
    }

    // Horizontal rule.
    if (/^---+$/.test(line.trim())) {
      blocks.push(
        <hr key={key++} className="my-5 border-[var(--codex-border)]" />,
      );
      i += 1;
      continue;
    }

    // Heading.
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const cls =
        level <= 1
          ? "mt-6 mb-2 font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[var(--codex-ink)]"
          : level === 2
            ? "mt-6 mb-2 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]"
            : "mt-4 mb-1.5 codex-label text-[var(--codex-ink)]";
      const Tag = `h${Math.min(level + 1, 6)}` as keyof React.JSX.IntrinsicElements;
      blocks.push(
        <Tag key={key++} className={cls}>
          {inline(h[2], `h${key}`)}
        </Tag>,
      );
      i += 1;
      continue;
    }

    // Table.
    if (line.trim().startsWith("|") && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1])) {
      const header = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(cells(lines[i]));
        i += 1;
      }
      blocks.push(
        <table
          key={key++}
          className="my-3 w-full border-collapse text-[13px]"
        >
          <thead>
            <tr>
              {header.map((c, ci) => (
                <th
                  key={ci}
                  className="border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-2 py-1 text-left font-semibold"
                >
                  {inline(c, `th${key}-${ci}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={ri}>
                {r.map((c, ci) => (
                  <td key={ci} className="border border-[var(--codex-border)] px-2 py-1">
                    {inline(c, `td${key}-${ri}-${ci}`)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>,
      );
      continue;
    }

    // Unordered list.
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={key++} className="my-2 list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
          {items.map((it, ii) => (
            <li key={ii}>{inline(it, `li${key}-${ii}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Paragraph (consume consecutive non-blank, non-special lines).
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].startsWith("```") &&
      !lines[i].startsWith("#") &&
      !/^---+$/.test(lines[i].trim()) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith("|")
    ) {
      para.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={key++} className="my-2 text-[13px] leading-relaxed text-[var(--codex-ink)]">
        {inline(para.join(" "), `p${key}`)}
      </p>,
    );
  }

  return <div>{blocks}</div>;
}
