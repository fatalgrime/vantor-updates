export const markdownLimit = 100_000;
export const maxImageBytes = 3 * 1024 * 1024;
export const maxUpdateImages = 50;
export const acceptedImageTypes = "image/png,image/jpeg,image/webp";

export type Selection = { start: number; end: number };
export type Edit = Selection & { value: string };

export function replaceMarkdown(
  value: string,
  range: Selection,
  text: string,
  select?: Selection,
): Edit {
  return {
    value: value.slice(0, range.start) + text + value.slice(range.end),
    start: range.start + (select?.start ?? text.length),
    end: range.start + (select?.end ?? text.length),
  };
}

export function wrapMarkdown(
  value: string,
  range: Selection,
  opening: string,
  closing = opening,
) {
  const text = value.slice(range.start, range.end);
  return replaceMarkdown(value, range, opening + text + closing, {
    start: opening.length,
    end: opening.length + text.length,
  });
}

export function prefixMarkdownLines(
  value: string,
  range: Selection,
  prefix: (line: number) => string,
  strip?: RegExp,
) {
  const start =
    range.start === 0 ? 0 : value.lastIndexOf("\n", range.start - 1) + 1;
  const nextLine = value.indexOf(
    "\n",
    Math.max(start, range.end - Number(range.end > range.start)),
  );
  const end = nextLine < 0 ? value.length : nextLine;
  const text = value
    .slice(start, end)
    .split("\n")
    .map(
      (line, index) => prefix(index) + (strip ? line.replace(strip, "") : line),
    )
    .join("\n");
  return replaceMarkdown(value, { start, end }, text, {
    start: text.length,
    end: text.length,
  });
}

export function markdownBlock(
  value: string,
  range: Selection,
  text: string,
  select?: Selection,
) {
  const left = value.slice(0, range.start);
  const right = value.slice(range.end);
  const before =
    left && !left.endsWith("\n\n") ? (left.endsWith("\n") ? "\n" : "\n\n") : "";
  const after =
    right && !right.startsWith("\n\n")
      ? right.startsWith("\n")
        ? "\n"
        : "\n\n"
      : "";
  return replaceMarkdown(
    value,
    range,
    before + text + after,
    select && {
      start: before.length + select.start,
      end: before.length + select.end,
    },
  );
}

export function markdownCode(
  value: string,
  range: Selection,
  language?: string,
) {
  const text = value.slice(range.start, range.end);
  const longest = Math.max(
    0,
    ...(text.match(/`+/g) ?? []).map((match) => match.length),
  );
  if (language !== undefined) {
    const fence = "`".repeat(Math.max(3, longest + 1));
    const start = fence.length + language.length + 1;
    return markdownBlock(
      value,
      range,
      `${fence}${language}\n${text}\n${fence}`,
      {
        start,
        end: start + text.length,
      },
    );
  }
  const fence = "`".repeat(longest + 1) + (/`/.test(text) ? " " : "");
  return wrapMarkdown(
    value,
    range,
    fence,
    fence.endsWith(" ") ? " " + fence.trimEnd() : fence,
  );
}

export function markdownLabel(value: string) {
  return value.replace(/[\r\n]+/g, " ").replace(/[\\[\]]/g, "\\$&");
}

export function markdownImage(url: string, alt: string, caption: string) {
  const title = caption
    .trim()
    .replace(/[\r\n]+/g, " ")
    .replace(/[\\"]/g, "\\$&");
  return `![${markdownLabel(alt)}](${url}${title ? ` "${title}"` : ""})`;
}

export function markdownLink(url: string, label: string) {
  const address = url.trim();
  if (!address || /[\s<>\\]/.test(address)) return null;
  if (!/^(?:\/(?!\/)|#|https?:\/\/|mailto:)/i.test(address)) return null;
  if (
    !address.startsWith("/") &&
    !address.startsWith("#") &&
    !URL.canParse(address)
  )
    return null;
  return `[${markdownLabel(label.trim() || address)}](<${address}>)`;
}
