import type { Metadata } from "next";
import { SiteLink as Link } from "@/components/site-link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for using Vantor Updates, including its staff portal.",
};

export default function TermsPage() {
  return (
    <article className="page-container policy-page">
      <header className="policy-heading">
        <h1>Terms of Service</h1>
        <p>
          These terms cover your use of Vantor Updates, including its public
          company updates, announcements, and staff portal.
        </p>
        <p className="policy-date">
          Effective date <time dateTime="2026-12-01">December 1, 2026</time>
        </p>
      </header>

      <section>
        <h2>Access and use</h2>
        <p>
          You may browse updates that have been published publicly. The staff
          portal is only for authorized users. Keep your password and recovery
          key private. If you think someone else has accessed your account,
          contact support.
        </p>
        <p>
          Use the site lawfully. Do not disrupt it, access drafts or accounts
          without permission, or upload harmful material.
        </p>
      </section>

      <section>
        <h2>Publishing content</h2>
        <p>
          If you publish for an organization, follow the permissions it has
          given you and publish only material you are allowed to share. Before
          publishing, check that the information is accurate and intended for
          public release. Do not include passwords, private records, or
          confidential information in public updates.
        </p>
      </section>

      <section>
        <h2>Updates and service availability</h2>
        <p>
          Published information may change. The site may also be unavailable
          during maintenance or service interruptions. For information that is
          time-sensitive, confirm the details with the relevant organization.
        </p>
        <p>
          Administrators may restrict a staff member’s access if their
          permissions change or if access needs to be limited to protect the
          site.
        </p>
        <p>These terms preserve any rights you have under applicable law.</p>
      </section>

      <section>
        <h2>Security</h2>
        <p>
          Do not bypass access controls, access another person’s account or
          nonpublic content, disrupt the site, or test its security without
          written permission. If you believe you have found a security issue,
          report it to{" "}
          <a href="mailto:updateshelp@vantor.one">updateshelp@vantor.one</a>.
          Do not include passwords or recovery keys in your report.
        </p>
      </section>

      <section>
        <h2>Privacy and questions</h2>
        <p>
          Read the <Link href="/privacy">Privacy Policy</Link> to learn how
          Vantor Updates handles information. Send questions about these terms
          or the site to{" "}
          <a href="mailto:updateshelp@vantor.one">updateshelp@vantor.one</a>.
        </p>
      </section>
    </article>
  );
}
