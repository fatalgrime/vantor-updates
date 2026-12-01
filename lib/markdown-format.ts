import type { PhrasingContent, Root } from "mdast";
import { visit } from "unist-util-visit";

const calloutLabels: Record<string, string> = {
  NOTE: "Note",
  TIP: "Tip",
  IMPORTANT: "Important",
  WARNING: "Warning",
  CAUTION: "Caution",
};

export function remarkUpdateFormat() {
  return (tree: Root) => {
    visit(tree, "text", (node, index, parent) => {
      if (!parent || index === undefined || !node.value.includes("++")) return;
      const parts = node.value.split(/\+\+([^+\r\n]+)\+\+/g);
      if (parts.length === 1) return;
      const children = parts.flatMap<PhrasingContent>((value, index) => {
        if (!value) return [];
        const text = { type: "text" as const, value };
        return index % 2
          ? [{ type: "emphasis", data: { hName: "u" }, children: [text] }]
          : [text];
      });
      parent.children.splice(index, 1, ...children);
      return index + children.length;
    });
    visit(tree, "blockquote", (node) => {
      const first = node.children[0];
      const text = first?.type === "paragraph" ? first.children[0] : undefined;
      if (text?.type !== "text") return;
      const marker = /^\[!([A-Z]+)\](?:\n|$)/.exec(text.value);
      if (!marker || !Object.hasOwn(calloutLabels, marker[1])) return;
      text.value = text.value.slice(marker[0].length);
      node.data = {
        hProperties: {
          className: [
            "markdown-callout",
            `markdown-callout-${marker[1].toLowerCase()}`,
          ],
        },
      };
      node.children.unshift({
        type: "paragraph",
        data: { hProperties: { className: ["markdown-callout-title"] } },
        children: [{ type: "text", value: calloutLabels[marker[1]] }],
      });
    });
    visit(tree, "paragraph", (node) => {
      const image = node.children[0];
      if (node.children.length !== 1 || image?.type !== "image" || !image.title)
        return;
      node.data = { hName: "figure" };
      // HAST cannot put a block caption in an ordinary Markdown paragraph.
      // The fixed figure and caption names are controlled by this renderer.
      node.data.hChildren = [
        {
          type: "element",
          tagName: "img",
          properties: { src: image.url, alt: image.alt ?? "" },
          children: [],
        },
        {
          type: "element",
          tagName: "figcaption",
          properties: {},
          children: [{ type: "text", value: image.title }],
        },
      ];
    });
  };
}
