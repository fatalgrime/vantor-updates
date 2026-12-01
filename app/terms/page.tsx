import type { Metadata } from "next";
import { SiteLink as Link } from "@/components/site-link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for using Vantor Updates and its staff portal.",
};

export default function TermsPage() {
  return (
    <article className="page-container policy-page">
      <header className="policy-heading">
        <h1>Terms of Service</h1>
        <p>
          These terms apply to Vantor Updates, including the public changelogs,
          site announcements, and staff portal.
        </p>
        <p className="policy-date">
          Last updated <time dateTime="2026-11-26">November 26, 2026</time>
        </p>
      </header>

      <section>
        <h2>Using Vantor Updates</h2>
        <p>
          Anyone can browse published updates. The staff portal is reserved for
          authorized users. Keep your password and recovery key private, and
          contact support if someone else may have accessed your account.
        </p>
        <p>
          Use the site lawfully. Do not disrupt the service, try to access
          drafts or accounts without permission, or upload harmful material.
        </p>
      </section>

      <section>
        <h2>Publishing content</h2>
        <p>
          If you publish on behalf of an organization, stay within the
          permissions it gives you and post only material you have permission to
          share. Check that your update is accurate and suitable for public
          release before publishing. Keep passwords, private records, and
          confidential information out of public updates.
        </p>
      </section>

      <section>
        <h2>Updates and availability</h2>
        <p>
          Published information can change, and the site may be unavailable
          during maintenance or interruptions. For time-sensitive information,
          confirm details with the relevant organization. Administrators can
          restrict staff access when permissions change or when needed to
          protect the site.
        </p>
        <p>These terms preserve any rights you have under applicable law.</p>
      </section>

      <section>
        <h2>Privacy and contact</h2>
        <p>
          The <Link href="/privacy">Privacy Policy</Link> explains how Vantor
          Updates handles information. Questions about these terms or the site
          can be sent to{" "}
          <a href="mailto:updateshelp@vantor.one">updateshelp@vantor.one</a>.
        </p>
      </section>
    </article>
  );
}
