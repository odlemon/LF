import type { Metadata } from "next";
import Link from "next/link";
import { HeroNavbar } from "@/components/landing/HeroNavbar";

export const metadata: Metadata = {
  title: "Firm buyer security brief | Lysp",
  description: "A printable summary of Lysp security controls and the facts still required for a firm pilot.",
};

const topics = [
  ["Hosting and residency", "The deployment record describes an Ubuntu VPS with PostgreSQL and object storage. The proposed Azure West Europe pilot has not been verified as deployed. Confirm the current hosting location, data residency and transfers before onboarding."],
  ["Tenant isolation", "The application scopes records and authorization to a firm. Cross-firm development checks were recorded on 27 November 2026. Repeat isolation checks against the intended pilot deployment."],
  ["Single sign-on and MFA", "Lysp supports OIDC sign-in and firm roles. The proposed pilot uses Microsoft Entra ID with MFA. The deployed identity policy and availability of password sign-in require verification."],
  ["Session timeout", "Repository defaults are eight hours for firm access tokens and 24 hours for client tokens. Deployed token lifetimes and idle sign-out have not been confirmed."],
  ["Backups and restore", "A development restore was documented on 27 November 2026. The proposed pilot target is 30 days of recovery. The live backup schedule, document recovery and latest restore test require operator confirmation."],
  ["Subprocessors and model regions", "The application supports OpenAI, Anthropic, Gemini, DeepSeek and compatible gateways. The active provider depends on firm configuration. The complete supplier register, enabled providers and processing regions require confirmation."],
  ["Retention", "Billing retention is configurable and access audit retention defaults to 400 days. The proposed billing period is 90 days. Confirm deployed settings and the retention schedule for documents, service logs and offboarding."],
  ["Data processing agreement", "An approved Lysp DPA and effective date have not been confirmed. Obtain the approved agreement and processor disclosures before sharing live firm data."],
  ["Penetration testing", "A proposed independent test targets the week of 18 January 2027, subject to approval and tester availability. No completed penetration test is claimed. Confirm scope, date and remediation before pilot access."],
] as const;

export default function BuyerBriefPage() {
  return (
    <div className="min-h-screen bg-[#fefefc] text-[#171717]">
      <div className="print:hidden"><HeroNavbar /></div>
      <main className="mx-auto max-w-5xl px-6 pb-16 pt-24 print:max-w-none print:px-0 print:pt-0">
        <Link href="/security" className="text-sm underline print:hidden">Back to security</Link>
        <header className="mb-6 mt-6 border-b border-black/15 pb-5">
          <p className="text-xs font-semibold uppercase tracking-widest">Firm buyer brief</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Security and data handling</h1>
          <p className="mt-2 text-sm text-black/70">Pilot preparation · 30 December 2026. Confirm outstanding operational and legal facts before onboarding.</p>
        </header>
        <dl className="grid gap-x-8 gap-y-4 md:grid-cols-2 print:grid-cols-2 print:gap-y-2">
          {topics.map(([title, answer]) => (
            <div key={title} className="break-inside-avoid border-b border-black/10 pb-3">
              <dt className="font-semibold">{title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-black/75 print:text-xs">{answer}</dd>
            </div>
          ))}
        </dl>
      </main>
    </div>
  );
}
