"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CreateTestRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/hr/tests/new");
  }, [router]);
  return null;
}
