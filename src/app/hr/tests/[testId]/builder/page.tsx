"use client";

import { useParams } from "next/navigation";
import TestBuilder from "@/components/TestBuilder";
import HrShell from "@/components/HrShell";

export default function EditTestBuilderPage() {
  const params = useParams<{ testId: string }>();
  return (
    <HrShell title="" subtitle="" builder>
      <TestBuilder testId={params.testId} />
    </HrShell>
  );
}
