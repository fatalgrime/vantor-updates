import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Vantor Updates handles visitor and staff information.",
};

export default function PrivacyPage() {
  return (
    <article className="page-container policy-page">
      <header className="policy-heading">
        <h1>Privacy Policy</h1>
        <p>
          This policy explains what information Vantor Updates handles when you
          visit the site, use a staff account, or contact support.
        </p>
        <p className="policy-date">
          Effective date <time dateTime="2026-12-01">December 1, 2026</time>
        </p>
      </header>

      <section>
        <h2>Visitors</h2>
        <p>
          You do not need an account to browse public updates and announcements.
          When you search, your search terms are sent to the site to find
          matching results. They may also appear in your browser history.
        </p>
        <p>
          The hosting service may process information about requests, such as
          IP addresses, URLs, and browser details, to deliver and secure the
          site and troubleshoot problems.
        </p>
      </section>

      <section>
        <h2>Staff accounts and activity</h2>
        <p>
          Staff account records include your name, sign-in email address, role,
          company permissions, and account status. Vantor Updates uses this
          information to sign you in and manage your access. Passwords and
          recovery keys are stored as hashes. The site counts sign-in attempts
          to limit repeated attempts.
        </p>
        <p>
          Activity records may include who took an action, when it happened,
          what the action was, and snapshots of the changes. Authorized staff
          use these records to review activity and troubleshoot problems.
          Account and activity records may be kept after an account is disabled
          so past work can still be attributed to the account.
        </p>
        <p>
          Staff can review and revoke their sessions in Preferences. A session
          record includes the device category, browser, operating system,
          sign-in time, recent activity time, and approximate country if the
          host provides it. Session records do not contain the raw IP address
          or browser identifier. Sign-out activity is recorded without session
          credentials or device details.
        </p>
      </section>

      <section>
        <h2>Cookies and browser storage</h2>
        <p>
          Cookies support staff sign-in by maintaining your session and
          protecting the sign-in process. Your browser also stores your
          appearance preference, remembers dismissed announcements, and
          records whether you have seen the cookie notice. Clear this site's
          data in your browser to reset those preferences. Clearing sign-in
          cookies will sign you out.
        </p>
      </section>

      <section>
        <h2>Service providers and public content</h2>
        <p>
          If Discord logging is enabled, Vantor Updates automatically sends
          system activity summaries to a Discord channel. A summary may include
          the action, outcome, time, staff display name, sign-in username, and
          relevant record identifiers. Registered email addresses are included
          only if Vantor enables them for that channel.
        </p>
        <p>
          The site's database is hosted by{" "}
          <a href="https://neon.com/security">Neon</a>. Vantor Updates loads the
          Montserrat font from{" "}
          <a href="https://fonts.google.com/faq">Google Fonts</a>. Your browser
          sends a request to Google Fonts when it loads the font.
        </p>
        <p>
          Published updates and announcements are public. This includes any
          information staff put in them. Other websites you visit through links
          on this site handle your information under their own policies.
        </p>
      </section>

      <section>
        <h2>Security safeguards</h2>
        <p>
          We use safeguards designed to reduce the risk of unauthorized access
          and misuse. Access to staff features is limited by roles and company
          permissions. Passwords and recovery keys are stored as hashes,
          repeated sign-in attempts are limited, staff sessions can be reviewed
          and revoked, and administrative activity is recorded. The site also
          applies browser security headers to restrict framing and resource
          loading. Production configuration requires an HTTPS site address and
          rejects database connections that explicitly disable SSL.
        </p>
        <p>
          These safeguards reduce risk but cannot guarantee that every attack
          or security incident will be prevented. If you suspect an account
          compromise or security issue, contact{" "}
          <a href="mailto:updateshelp@vantor.one">updateshelp@vantor.one</a>. Do
          not send passwords or recovery keys.
        </p>
      </section>

      <section>
        <h2>Privacy requests and contact</h2>
        <p>
          To ask about your information or request access, correction, or
          deletion, email{" "}
          <a href="mailto:updateshelp@vantor.one">updateshelp@vantor.one</a>.
          When you contact support, we receive your email address and the
          information you choose to include. Do not include passwords or
          recovery keys in support messages.
        </p>
      </section>
    </article>
  );
}
