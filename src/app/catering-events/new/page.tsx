"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CateringEventForm } from "@/components/CateringEventForm";

function NewCateringEventContent() {
  const searchParams = useSearchParams();
  const quotationId = searchParams.get("quotationId") || undefined;
  return <CateringEventForm mode="create" quotationId={quotationId} />;
}

export default function NewCateringEventPage() {
  return (
    <Suspense
      fallback={<div className="p-8 text-ink-muted text-sm text-center">Loading form...</div>}
    >
      <NewCateringEventContent />
    </Suspense>
  );
}
