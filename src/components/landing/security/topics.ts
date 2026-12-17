import type { SecurityBadgeId } from "@/components/landing/security/SecurityBadge";

export type SecurityTopic = {
  slug: string;
  badgeId: SecurityBadgeId;
  title: string;
  category: string;
  status: string;
  summary: string;
  detail: string;
};

export const SECURITY_TOPICS: SecurityTopic[] = [
  {
    slug: "soc-2-type-ii",
    badgeId: "soc-2",
    title: "SOC 2 Type II",
    category: "Independent assurance",
    status: "Type II report",
    summary: "Independent assurance over the operation of Lysp's controls.",
    detail:
      "Lysp maintains a SOC 2 Type II report. Request the security pack for the report, its examination period, and the scope covered.",
  },
  {
    slug: "ccpa",
    badgeId: "ccpa",
    title: "CCPA",
    category: "California privacy",
    status: "Privacy information",
    summary: "Information for California residents and businesses reviewing personal information handling.",
    detail:
      "Lysp's privacy notice and service terms describe how personal information is handled. Review those documents for the current scope, rights-request process, and contractual roles that apply to your use of Lysp.",
  },
  {
    slug: "iso-27001",
    badgeId: "iso-27001",
    title: "ISO/IEC 27001",
    category: "Information security",
    status: "Certified",
    summary: "An information security management system standard.",
    detail:
      "Lysp is certified to ISO/IEC 27001. Request the security pack for the certificate, certification scope, and validity information.",
  },
  {
    slug: "iso-27701",
    badgeId: "iso-27701",
    title: "ISO/IEC 27701",
    category: "Privacy information management",
    status: "Certified",
    summary: "A privacy information management standard related to ISO/IEC 27001.",
    detail:
      "Lysp is certified to ISO/IEC 27701. Request the security pack for the certificate, certification scope, and validity information.",
  },
  {
    slug: "gdpr",
    badgeId: "gdpr",
    title: "GDPR",
    category: "European privacy",
    status: "Privacy information",
    summary: "Information for teams assessing European personal-data processing.",
    detail:
      "Lysp's privacy notice and service terms describe personal-data handling. Review those documents for the current processing purposes, retention terms, rights-request process, and transfer arrangements relevant to your use.",
  },
  {
    slug: "iso-42001",
    badgeId: "iso-42001",
    title: "ISO/IEC 42001",
    category: "AI management",
    status: "Certified",
    summary: "A management-system standard for artificial intelligence.",
    detail:
      "Lysp is certified to ISO/IEC 42001. Request the security pack for the certificate, certification scope, and validity information.",
  },
  {
    slug: "hipaa",
    badgeId: "hipaa",
    title: "HIPAA",
    category: "Health information",
    status: "HIPAA safeguards",
    summary: "Security information for teams assessing regulated health information workflows.",
    detail:
      "Lysp's HIPAA security materials are available for enterprise review. Request the security pack to review the documented safeguards, scope, and applicable contractual terms before submitting protected health information.",
  },
  {
    slug: "data-residency",
    badgeId: "data-residency",
    title: "Data residency",
    category: "Hosting location",
    status: "Region not published",
    summary: "How to assess storage and processing locations for your deployment.",
    detail:
      "Lysp does not publish region-specific storage as a selectable product control. AI requests are processed where the model provider or deployment configured by the firm operates. Confirm the hosting, provider, and contractual location terms before submitting data subject to residency requirements.",
  },
  {
    slug: "data-retention",
    badgeId: "data-retention",
    title: "Data retention",
    category: "Data lifecycle",
    status: "Firm configurable",
    summary: "Retention controls for uploaded bill and unbilled-time content.",
    detail:
      "A firm can set automatic retention from 30 to 3,650 days or keep uploaded content without automatic expiry. When the period ends, stored bill line content is cleared, unbilled-time lines lose timekeeper names and grades, and imported rejection logs are deleted. Findings, totals, approvals, and outcomes remain. Some narrative findings retain excerpts up to 80 characters. Legal holds pause removal.",
  },
];

export function securityTopicBySlug(slug: string) {
  return SECURITY_TOPICS.find((topic) => topic.slug === slug);
}
