"use client";

import { use } from "react";
import { BillForm } from "@/components/BillForm";

export default function EditBillPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <BillForm mode="edit" billId={id} />;
}
