"use client";

import { use } from "react";
import { FarmhouseBillForm } from "@/components/FarmhouseBillForm";

export default function EditFarmhouseBillPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <FarmhouseBillForm mode="edit" billId={id} />;
}
