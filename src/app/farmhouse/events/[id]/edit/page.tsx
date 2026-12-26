"use client";

import { use } from "react";
import { FarmhouseEventForm } from "@/components/FarmhouseEventForm";

export default function EditFarmhouseEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <FarmhouseEventForm mode="edit" eventId={id} />;
}
