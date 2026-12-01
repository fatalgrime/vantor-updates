import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Vantor Updates handles visitor and staff account information.",
};

export default function PrivacyPage() {
  return (
    <article className="page-container policy-page">
      <header className="policy-heading">
        <h1>Privacy Policy</h1>
        <p>
          This policy describes how Vantor Updates handles information when you
          browse the site, use a staff account, or contact support.
        </p>
        <p className="policy-date">
          Last updated <time dateTime="2026-11-26">November 26, 2026</time>
        </p>
      </header>

      <section>
        <h2>Visitors</h2>
        <p>
          You can browse public changelogs and announcements without an account.
          Search terms are sent to the site to return matching results and may
          appear in your browser history. The hosting service may process
          request details such as IP addresses, URLs, and browser information
          for site delivery, security, and troubleshooting.
        </p>
      </section>

      <section>
        <h2>Staff accounts and activity</h2>
        <p>
          Staff records include your name, sign-in email address, role, company
          permissions, and account status. We use those details to sign you in
          and control what you can access. Passwords and recovery access keys
          are stored as hashes. The site records sign-in attempt counts to limit
          repeated attempts.
        </p>
        <p>
          Administrative activity records can include the user, time, action,
          and snapshots of changes. Authorized staff use these records to review
          changes and troubleshoot problems. Staff account and activity records
          can remain after an account is disabled so past work can still be
          attributed.
        </p>
        <p>
          Staff can review and revoke sessions in Preferences. Session records
          keep a device category, browser, operating system, sign-in and recent
          activity times, and approximate country when the host supplies it.
          Session records do not store the raw IP address or browser identifier.
          The audit log records sign-out actions without session credentials or
          device details.
        </p>
      </section>

      <section>
        <h2>Cookies and browser storage</h2>
        <p>
          Staff sign-in uses cookies to maintain the session and protect the
          sign-in process. Your browser also stores your appearance preference
          and remembers announcements you dismiss. You can clear site data in
          your browser to reset those preferences. Clearing sign-in cookies
          signs you out.
        </p>
      </section>

      <section>
        <h2>Service providers and public content</h2>
        <p>
          When Discord logging is configured, Vantor Updates sends system
          activity summaries to a Discord channel automatically. The summaries
          can include the action, outcome, timestamp, staff display name,
          sign-in username, and relevant record identifiers. Registered email
          addresses are included only when Vantor explicitly enables them for
          that channel.
        </p>
        <p>
          Vantor Updates uses <a href="https://neon.com/security">Neon</a> to
          host its database. The site loads Montserrat from{" "}
          <a href="https://fonts.google.com/faq">Google Fonts</a>, which
          receives a request from your browser when the font is loaded.
        </p>
        <p>
          Published updates and announcements are public, including any
          information staff include in them. If you follow a link to another
          website, that website handles your information under its own policies.
        </p>
      </section>

      <section>
        <h2>Privacy requests and contact</h2>
        <p>
          Email{" "}
          <a href="mailto:updateshelp@vantor.one">updateshelp@vantor.one</a> to
          ask about your information or request access, correction, or deletion.
          When you email support, we receive your address and the information
          you choose to share. Keep passwords and recovery keys out of support
          messages.
        </p>
      </section>
    </article>
  );
}
