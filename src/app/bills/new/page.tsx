"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { BillForm } from "@/components/BillForm";

function NewBillContent() {
  const searchParams = useSearchParams();
  const quotationId = searchParams.get("quotationId") || undefined;
  return <BillForm mode="create" quotationId={quotationId} />;
}

export default function NewBillPage() {
  return (
    <Suspense fallback={<div className="p-8 text-ink-muted text-sm">Loading...</div>}>
      <NewBillContent />
    </Suspense>
  );
}
