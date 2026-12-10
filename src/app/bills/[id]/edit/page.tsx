"use client";

import { use } from "react";
import { BillForm } from "@/components/BillForm";

export default function EditBillPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fromConversion?: string }>;
}) {
  const { id } = use(params);
  const sp = use(searchParams);
  return (
    <BillForm
      mode="edit"
      billId={id}
      fromConversion={sp?.fromConversion === "1"}
    />
  );
}
