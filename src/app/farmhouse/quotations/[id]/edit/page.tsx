"use client";

import { use } from "react";
import { FarmhouseQuotationForm } from "@/components/FarmhouseQuotationForm";

export default function EditFarmhouseQuotationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <FarmhouseQuotationForm mode="edit" quotationId={id} />;
}
