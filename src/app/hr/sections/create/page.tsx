"use client";

import HrShell from "@/components/HrShell";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Test = { TestID: string; Title: string; TestType: string };

type PageProps = { searchParams?: { testId?: string } };

export default function CreateSectionPage({ searchParams }: PageProps) {
  const router = useRouter();
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";

  const [tests, setTests] = useState<Test[]>([]);
  const [testId, setTestId] = useState(searchParams?.testId ?? "");
  const [sectionName, setSectionName] = useState("");
  const [sortOrder, setSortOrder] = useState(1);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const loadTests = async () => {
      const resp = await fetch(`${baseUrl}/api/hr/tests`);
      if (!resp.ok) return;
      const rows = (await resp.json()) as Test[];
      setTests(rows);
      if (!testId && rows[0]) setTestId(rows[0].TestID);
    };
    void loadTests();
  }, [baseUrl]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resp = await fetch(`${baseUrl}/api/hr/test-sections`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ testId, sectionName, sectionType: "default", weight: 1, sortOrder }),
    });
    const body = await resp.json().catch(() => null);
    if (!resp.ok) {
      setMessage(body?.error ?? "Failed to create section");
      return;
    }
    router.push(`/hr/sections/${body.sectionId}/questions`);
  };

  return (
    <HrShell title="Create Section" subtitle="Organize your assessment into logical parts (e.g. Frontend Basics, Algorithms).">
      <div className="hr-grid" style={{ maxWidth: 700 }}>
        <form onSubmit={onSubmit} className="hr-card" style={{ display: "grid", gap: 24 }}>
          <label className="hr-label">
            Target Assessment
            <select className="hr-select" value={testId} onChange={(e) => setTestId(e.target.value)} required>
              <option value="">Select test...</option>
              {tests.map((t) => (
                <option key={t.TestID} value={t.TestID}>
                  {t.Title} ({t.TestType})
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 80px", gap: 20 }}>
            <label className="hr-label">
              Section Name
              <input 
                className="hr-input" 
                value={sectionName} 
                onChange={(e) => setSectionName(e.target.value)} 
                placeholder="e.g. Technical Skills"
                required 
              />
            </label>
            <label className="hr-label">
              Order
              <input className="hr-input" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} />
            </label>
          </div>

          <div className="hr-actions" style={{ marginTop: 12, paddingTop: 20, borderTop: "1px solid var(--border)" }}>
            <button className="btn btn-primary" type="submit">
              <span>➕</span> Create & Map Questions
            </button>
            <button className="btn btn-secondary" type="button" onClick={() => router.back()}>
              Cancel
            </button>
          </div>
        </form>
        {message && <div className="hr-alert"><span>ℹ️</span> {message}</div>}
      </div>
    </HrShell>
  );
}

