import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";

const processor = unified().use(remarkParse).use(remarkGfm);
const assetPath = /^\/api\/assets\/([a-z0-9-]{1,80})$/;

export function assetIdFromPath(path: string) {
  return assetPath.exec(path)?.[1];
}

export function markdownImageIds(body: string) {
  const tree = processor.parse(body);
  const definitions = new Map<string, string>();
  const ids = new Set<string>();
  function add(url: string) {
    const id = assetIdFromPath(url);
    if (id) ids.add(id);
  }
  visit(tree, "definition", (node) => {
    if (!definitions.has(node.identifier))
      definitions.set(node.identifier, node.url);
  });
  visit(tree, "image", (node) => add(node.url));
  visit(tree, "imageReference", (node) =>
    add(definitions.get(node.identifier) ?? ""),
  );
  return [...ids];
}

export function editableMarkdownImages(body: string) {
  const images: {
    url: string;
    alt: string;
    caption: string;
    start: number;
    end: number;
  }[] = [];
  visit(processor.parse(body), "image", (node) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined || !assetIdFromPath(node.url))
      return;
    images.push({
      url: node.url,
      alt: node.alt ?? "",
      caption: node.title ?? "",
      start,
      end,
    });
  });
  return images;
}
