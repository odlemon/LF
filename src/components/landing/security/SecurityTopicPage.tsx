import Link from "next/link";
import { HiArrowLeft, HiArrowRight } from "react-icons/hi";
import { MARKETING_SHELL, PageHeroHeader } from "@/components/landing/editorial";
import { SecurityBadge } from "@/components/landing/security/SecurityBadge";
import { SECURITY_TOPICS, type SecurityTopic } from "@/components/landing/security/topics";

export function SecurityTopicPage({ topic }: { topic: SecurityTopic }) {
  const relatedTopics = SECURITY_TOPICS.filter((item) => item.slug !== topic.slug);

  return (
    <div className="relative w-full overflow-hidden bg-[#fefefc] text-[#0a0a0a]">
      <section className="relative border-b border-black/[0.06]">
        <div className={`${MARKETING_SHELL} pt-12 sm:pt-16 pb-12 sm:pb-16`}>
          <Link
            href="/security#topics"
            className="mb-8 inline-flex min-h-9 items-center gap-2 rounded-full border border-black/[0.12] bg-white px-4 text-sm font-medium text-[#0a0a0a]/70 transition-colors hover:bg-[#f7f7f5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          >
            <HiArrowLeft className="h-4 w-4" />
            Security overview
          </Link>
          <PageHeroHeader eyebrow={topic.category} title={topic.title} description={topic.summary}>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <span className="flex h-20 w-20 shrink-0 items-center justify-center">
                <SecurityBadge id={topic.badgeId} title={topic.title} />
              </span>
              <span className="inline-flex min-h-8 items-center rounded-full border border-black/[0.12] bg-white px-4 py-1 text-xs font-semibold text-[#0a0a0a]/70">
                {topic.status}
              </span>
            </div>
          </PageHeroHeader>
        </div>
      </section>

      <section className="relative">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-6 px-4 py-12 sm:px-8 sm:py-16 lg:grid-cols-12 lg:gap-8 lg:px-10">
          <article className="min-w-0 rounded-[1.5rem] border border-black/[0.08] bg-white p-6 sm:p-8 lg:col-span-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0a0a0a]/55">
              Current published status
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">{topic.status}</h2>
            <p className="mt-5 text-[15px] leading-relaxed text-[#0a0a0a]/70">{topic.detail}</p>
            <Link
              href="/security#controls"
              className="mt-8 inline-flex min-h-9 items-center gap-2 rounded-full bg-[#0a0a0a] px-5 text-sm font-semibold text-white transition-colors hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
            >
              Review product controls
              <HiArrowRight className="h-4 w-4" />
            </Link>
          </article>

          <aside className="min-w-0 rounded-[1.5rem] border border-black/[0.08] bg-[#f7f7f5] p-6 sm:p-8 lg:col-span-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0a0a0a]/55">
              Security library
            </p>
            <h2 className="mt-3 text-lg font-semibold tracking-tight">Related topics</h2>
            <ul className="mt-5 space-y-1">
              {relatedTopics.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/security/${item.slug}`}
                    className="flex min-h-10 items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#0a0a0a]/70 transition-colors hover:bg-white hover:text-[#0a0a0a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-black"
                  >
                    <span className="min-w-0">{item.title}</span>
                    <HiArrowRight className="h-4 w-4 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </section>
    </div>
  );
}
