import type { Metadata } from "next";
import { PolicyDocument } from "@/components/policy-document";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for using Vantor Updates, including its staff portal.",
};

export default function TermsPage() {
  return (
    <PolicyDocument
      title="Terms of Service"
      body={body}
      relatedHref="/privacy"
      relatedTitle="Privacy Policy"
    />
  );
}

const body = `## 1. Introduction and acceptance

Vantor Updates is a platform operated by Vantor that provides centralized access to the latest announcements, changelogs, features, improvements, and other developments across Vantor and its companies and subsidiaries.

These Terms of Service govern your access to and use of Vantor Updates, including its publicly accessible content, authenticated services, administrative features, and associated resources.

By accessing or using Vantor Updates, you agree to comply with these Terms of Service and all applicable laws and regulations. If you do not agree to these terms, you must discontinue your use of the platform.

## 2. Public access

Members of the public may access Vantor Updates without creating an account or signing in. Public access is limited to published content, which may include:

- Official announcements;
- Published changelogs;
- Feature releases and improvements;
- Company and subsidiary updates;
- Other information designated for public distribution.

Public access does not grant permission to access restricted information, unpublished content, administrative interfaces, databases, or other internal Vantor resources.

## 3. Account eligibility and authorization

Vantor Updates is not an open-registration platform. Accounts are issued exclusively to eligible individuals who have a legitimate organizational need for authenticated access.

To qualify for an account, an individual must meet at least one of the following requirements:

- Be employed by Vantor and officially assigned to Vantor Updates; or
- Be an owner or hold a significant leadership, management, or operational role within a recognized Vantor company or subsidiary.

Meeting these requirements does not automatically entitle an individual to an account. All accounts must be authorized and assigned by a designated Vantor Updates site administrator.

Vantor reserves the right to approve, deny, restrict, suspend, or revoke access at its discretion, subject to applicable law.

## 4. Account management and access revocation

Access to Vantor Updates is a privilege granted for authorized organizational purposes and is not a permanent entitlement.

Vantor may deny or revoke access when:

- An individual no longer requires access to perform their assigned responsibilities;
- An individual's employment, affiliation, position, or responsibilities change;
- An individual leaves Vantor or an affiliated company or subsidiary;
- An account presents a security or operational risk;
- An individual violates these Terms of Service or other applicable Vantor policies;
- Vantor otherwise determines that continued access is unnecessary or inappropriate.

Access may be restricted or terminated without prior notice when necessary to protect Vantor, its systems, its information, or its users.

## 5. Account security and responsibilities

Authorized users are responsible for maintaining the confidentiality and security of their account credentials.

Users must:

- Use their accounts exclusively for authorized purposes;
- Protect their login credentials from unauthorized access;
- Refrain from sharing, transferring, or lending their accounts;
- Immediately report suspected account compromise or unauthorized activity;
- Comply with all applicable Vantor security requirements;
- Access only the information and features necessary for their assigned responsibilities.

Users must not permit another individual to access Vantor Updates through their assigned account without explicit authorization from Vantor.

## 6. Acceptable use

All users, including public visitors and authorized account holders, must use Vantor Updates responsibly, lawfully, and in accordance with its intended purpose.

The following activities are strictly prohibited:

- Attempting to gain unauthorized access to accounts, databases, systems, or restricted resources;
- Circumventing authentication, authorization, or security mechanisms;
- Exploiting vulnerabilities without explicit written authorization;
- Introducing malicious software, harmful code, or other disruptive materials;
- Conducting denial-of-service attacks or intentionally disrupting platform availability;
- Unauthorized collection, extraction, modification, disclosure, or destruction of information;
- Impersonating another individual or misrepresenting organizational authority;
- Publishing fraudulent, misleading, malicious, or unauthorized content;
- Using Vantor resources to facilitate unlawful activity;
- Interfering with the security, integrity, or normal operation of Vantor Updates or other Vantor resources.

## 7. Zero-tolerance policy for system misuse and computer crimes

Vantor maintains a strict zero-tolerance policy regarding system misuse, unauthorized access, malicious activity, and computer-related crimes committed against, through, or using Vantor resources.

Suspected violations may be investigated, documented, and referred to appropriate law enforcement authorities where warranted or required by law.

Violations may result in one or more of the following actions:

- Immediate suspension or termination of account access;
- Permanent exclusion or blacklisting from Vantor Updates;
- Revocation of access to other Vantor resources;
- Internal disciplinary action;
- Termination of employment or organizational affiliation, where applicable;
- Preservation of relevant evidence and referral to law enforcement;
- Civil or other legal action where appropriate.

Vantor reserves the right to take immediate protective action while investigating suspected violations.

## 8. Content publishing and confidentiality

Authorized users may create, edit, manage, or publish content only within the permissions assigned to their accounts.

Users responsible for publishing content must ensure that information is accurate, appropriate, authorized for release, and consistent with applicable Vantor policies.

Unpublished changelogs, drafts, internal announcements, administrative information, and other restricted materials must remain confidential unless their disclosure is expressly authorized.

Vantor reserves the right to review, modify, unpublish, or remove content that is inaccurate, inappropriate, unauthorized, or otherwise inconsistent with organizational requirements.

## 9. Intellectual property

Unless otherwise indicated, content, branding, logos, designs, software, and other materials made available through Vantor Updates are owned by or licensed to Vantor, its respective companies, subsidiaries, or applicable rights holders.

Publicly accessible content may be viewed and shared through ordinary links for lawful informational purposes.

Users may not misrepresent ownership, falsely imply affiliation or endorsement, or reproduce and distribute protected materials in a manner that infringes applicable intellectual property rights.

## 10. Platform security and monitoring

Vantor reserves the right to implement reasonable security controls and monitor activity involving its systems for legitimate operational, administrative, and security purposes.

Such activities may include reviewing account activity, authentication attempts, administrative actions, security events, and suspected policy violations, where such information is collected.

Monitoring and related data processing are subject to the Vantor Updates Privacy Policy and applicable law.

## 11. Platform availability and accuracy

Vantor strives to maintain a secure, reliable, and accessible platform. However, uninterrupted availability, complete accuracy, and error-free operation cannot be guaranteed.

Vantor Updates may be modified, temporarily suspended, or discontinued for maintenance, security, operational, or organizational reasons.

Published announcements and changelogs may be revised, corrected, or removed as necessary. Announcements concerning future features or developments do not constitute a guarantee of release or availability.

## 12. Third-party services

Vantor Updates utilizes third-party infrastructure services to support platform operations, including Neon for database infrastructure.

The use of these services does not authorize users to access, interfere with, or otherwise misuse third-party infrastructure.

External websites linked through Vantor Updates may be governed by their own terms and privacy policies.

## 13. Disclaimer and limitation of liability

To the maximum extent permitted by applicable law, Vantor Updates is provided on an “as is” and “as available” basis without guarantees or warranties regarding availability, accuracy, reliability, or suitability for a particular purpose.

To the extent permitted by law, Vantor shall not be liable for indirect, incidental, consequential, or other damages arising from the use of, or inability to use, Vantor Updates.

Nothing in these Terms of Service excludes or limits liability or legal rights that cannot lawfully be excluded or limited.

## 14. Changes to these Terms of Service

Vantor reserves the right to amend these Terms of Service to reflect changes in platform functionality, organizational requirements, security practices, or applicable law.

Updated terms will be published through Vantor Updates with a revised “Last Updated” date. Where required, additional notice or consent will be provided.

Continued use of the platform following the effective date of revised terms constitutes acceptance to the extent permitted by applicable law.

## 15. Governing law and severability

These Terms of Service are subject to applicable laws and regulations.

If any provision is determined to be invalid or unenforceable, the remaining provisions shall remain in effect to the extent permitted by law.

## 16. Contact and reporting

Questions regarding these Terms of Service, account authorization, suspected security vulnerabilities, or policy violations should be directed to Vantor through its designated administrative or official contact channels.

**Official Platform:** https://updates.vantor.group`;
