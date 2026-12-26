"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { FarmhouseBillForm } from "@/components/FarmhouseBillForm";

function Content() {
  const sp = useSearchParams();
  return <FarmhouseBillForm mode="create" eventId={sp.get("eventId") || undefined} />;
}

export default function NewFarmhouseBillPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-ink-muted text-sm">Loading...</div>}>
      <Content />
    </Suspense>
  );
}
