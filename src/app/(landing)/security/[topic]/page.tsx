import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HeroNavbar } from "@/components/landing/HeroNavbar";
import { FooterSection } from "@/components/landing/FooterSection";
import { SecurityTopicPage } from "@/components/landing/security/SecurityTopicPage";
import { SECURITY_TOPICS, securityTopicBySlug } from "@/components/landing/security/topics";

type Props = { params: Promise<{ topic: string }> };

export function generateStaticParams() {
  return SECURITY_TOPICS.map((topic) => ({ topic: topic.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { topic: slug } = await params;
  const topic = securityTopicBySlug(slug);
  if (!topic) return { title: "Security topic - Lysp" };
  return {
    title: `${topic.title} security information - Lysp`,
    description: topic.summary,
  };
}

export default async function SecurityTopicRoute({ params }: Props) {
  const { topic: slug } = await params;
  const topic = securityTopicBySlug(slug);
  if (!topic) notFound();

  return (
    <div className="flex min-h-screen w-full flex-col overflow-hidden bg-[#fefefc]">
      <HeroNavbar />
      <main className="flex-1 pt-14 sm:pt-16">
        <SecurityTopicPage topic={topic} />
      </main>
      <FooterSection />
    </div>
  );
}
