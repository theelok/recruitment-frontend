"use client";

import HrShell from "@/components/HrShell";
import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type Test = { TestID: string; Title: string; TestType: string };

export default function EditSectionPage() {
  const router = useRouter();
  const params = useParams<{ sectionId: string }>();
  const sectionId = params.sectionId;
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";

  const [tests, setTests] = useState<Test[]>([]);
  const [testId, setTestId] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [sortOrder, setSortOrder] = useState(1);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const load = async () => {
      const [testsResp, sectionResp] = await Promise.all([
        fetch(`${baseUrl}/api/hr/tests`),
        fetch(`${baseUrl}/api/hr/test-sections/${sectionId}`),
      ]);
      if (testsResp.ok) setTests(await testsResp.json());
      if (sectionResp.ok) {
        const s = await sectionResp.json();
        setTestId(s.TestID ?? s.testId ?? "");
        setSectionName(s.SectionName ?? s.sectionName ?? "");
        setSortOrder(Number(s.SortOrder ?? s.sortOrder ?? 1));
      }
    };
    void load();
  }, [baseUrl, sectionId]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resp = await fetch(`${baseUrl}/api/hr/test-sections/${sectionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ testId, sectionName, sectionType: "default", weight: 1, sortOrder }),
    });
    const body = await resp.json().catch(() => null);
    if (!resp.ok) {
      setMessage(body?.error ?? "Failed to update section");
      return;
    }
    router.push(`/hr/sections/${sectionId}/questions`);
  };

  return (
    <HrShell title="Edit Section" subtitle="Update section settings then continue to question mapping.">
      <form onSubmit={onSubmit} className="hr-grid" style={{ maxWidth: 760 }}>
        <label className="hr-label">
          Test
          <select className="hr-select" value={testId} onChange={(e) => setTestId(e.target.value)} required>
            <option value="">Select test</option>
            {tests.map((t) => (
              <option key={t.TestID} value={t.TestID}>
                {t.Title} ({t.TestType})
              </option>
            ))}
          </select>
        </label>
        <label className="hr-label">
          Section Name
          <input className="hr-input" value={sectionName} onChange={(e) => setSectionName(e.target.value)} required />
        </label>
        <label className="hr-label">
          Sort Order
          <input className="hr-input" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} />
        </label>
        <button className="primary">Update Section and Continue</button>
      </form>
      {message && <div className="hr-alert">{message}</div>}
    </HrShell>
  );
}

