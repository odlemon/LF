"use client";

import { use } from "react";
import Link from "next/link";
import { HiArrowLeft } from "react-icons/hi";
import { PricingFrontDoor } from "@/modules/pricing/components/PricingFrontDoor";

export default function PricingFrontDoorPage({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = use(params);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-canvas">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <Link
          href={`/pricing-requests/${encodeURIComponent(uid)}/pricing`}
          className="mb-5 inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm font-semibold text-ink/70 transition-colors hover:bg-hover hover:text-ink"
        >
          <HiArrowLeft className="size-4" aria-hidden="true" />
          Back to pricing
        </Link>
        <PricingFrontDoor requestUid={uid} />
      </div>
    </div>
  );
}
