"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export default function EditTestRedirectPage() {
  const router = useRouter();
  const params = useParams<{ testId: string }>();
  useEffect(() => {
    router.replace(`/hr/tests/${params.testId}/builder`);
  }, [router, params.testId]);
  return null;
}
