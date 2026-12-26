"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { FarmhouseEventForm } from "@/components/FarmhouseEventForm";

function Content() {
  const sp = useSearchParams();
  return <FarmhouseEventForm mode="create" quotationId={sp.get("quotationId") || undefined} />;
}

export default function NewFarmhouseEventPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-ink-muted text-sm">Loading...</div>}>
      <Content />
    </Suspense>
  );
}
