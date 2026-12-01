"use client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { remarkUpdateFormat } from "@/lib/markdown-format";
export function Markdown({ body }: { body: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkUpdateFormat]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          a: ({ children, href }) => (
            <a href={href} rel="noopener noreferrer">
              {children}
            </a>
          ),
          img: ({ src, alt }) =>
            typeof src === "string" &&
            /^\/api\/assets\/[a-z0-9-]+$/.test(src) ? (
              <img src={src} alt={alt ?? ""} loading="lazy" />
            ) : (
              <span>[Image unavailable: {alt}]</span>
            ),
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  );
}
