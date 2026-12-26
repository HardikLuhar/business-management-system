"use client";

import { use } from "react";
import { CateringEventForm } from "@/components/CateringEventForm";

export default function EditCateringEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <CateringEventForm mode="edit" eventId={id} />;
}
