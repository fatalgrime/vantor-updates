import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { SiteLink } from "./site-link";
import styles from "./policy-document.module.css";

const publicationDate = "2026-12-07";
const publicationLabel = "December 7, 2026";
const website = "https://updates.vantor.group";

export function PolicyDocument({
  title,
  body,
  relatedHref,
  relatedTitle,
}: {
  title: string;
  body: string;
  relatedHref: string;
  relatedTitle: string;
}) {
  const sections = body
    .split(/^## /m)
    .slice(1)
    .map((section) => {
      const headingEnd = section.indexOf("\n");
      const heading = section.slice(0, headingEnd);
      const id = heading
        .replace(/^\d+\. /, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/-$/, "");
      return { id, heading, content: section.slice(headingEnd).trim() };
    });

  return (
    <article className={`page-container ${styles.page}`}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Vantor Updates</p>
        <h1>{title}</h1>
        <dl className={styles.metadata}>
          <div>
            <dt>Effective date</dt>
            <dd>
              <time dateTime={publicationDate}>{publicationLabel}</time>
            </dd>
          </div>
          <div>
            <dt>Last updated</dt>
            <dd>
              <time dateTime={publicationDate}>{publicationLabel}</time>
            </dd>
          </div>
          <div>
            <dt>Website</dt>
            <dd>
              <a href={website}>updates.vantor.group</a>
            </dd>
          </div>
        </dl>
      </header>

      <div className={styles.layout}>
        <nav aria-labelledby="policy-contents" className={styles.contents}>
          <h2 id="policy-contents">On this page</h2>
          <ul>
            {sections.map(({ id, heading }) => (
              <li key={id}>
                <a href={`#${id}`}>{heading}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.document}>
          {sections.map(({ id, heading, content }) => (
            <section key={id} className={styles.section}>
              <h2 id={id}>{heading}</h2>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {content}
              </ReactMarkdown>
            </section>
          ))}
          <footer className={styles.footer}>
            <SiteLink href={relatedHref}>{relatedTitle}</SiteLink>
            <span>© 2026 Vantor. All rights reserved.</span>
          </footer>
        </div>
      </div>
    </article>
  );
}
