"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import HrShell from "@/components/HrShell";

type Section = { SectionID: string; SectionName?: string | null; SortOrder?: number | null };
type Test = { TestID: string; Title: string };

export default function TestSectionsPage() {
  const router = useRouter();
  const params = useParams<{ testId: string }>();
  const testId = params.testId;
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";

  const [testTitle, setTestTitle] = useState(testId);
  const [sections, setSections] = useState<Section[]>([]);
  const [sectionName, setSectionName] = useState("");
  const [sortOrder, setSortOrder] = useState(1);
  const [message, setMessage] = useState("");

  const loadData = async () => {
    const [testsResp, sectionsResp] = await Promise.all([
      fetch(`${baseUrl}/api/hr/tests`),
      fetch(`${baseUrl}/api/hr/sections?testId=${encodeURIComponent(testId)}`),
    ]);
    if (testsResp.ok) {
      const tests = (await testsResp.json()) as Test[];
      const selected = tests.find((t) => t.TestID === testId);
      if (selected) setTestTitle(selected.Title);
    }
    if (sectionsResp.ok) setSections(await sectionsResp.json());
  };

  useEffect(() => {
    void loadData();
  }, [testId]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage("");
    const response = await fetch(`${baseUrl}/api/hr/test-sections`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        testId,
        sectionName,
        sectionType: "default",
        weight: 1,
        sortOrder,
      }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setMessage(body?.error ?? "Failed to create section");
      return;
    }
    setSectionName("");
    setMessage("Section created");
    await loadData();
  };

  return (
    <HrShell title="Step 2 - Create Sections" subtitle={`Test: ${testTitle}`}>
      <form onSubmit={onSubmit} className="hr-grid" style={{ maxWidth: 680 }}>
        <label className="hr-label">
          Section Name
          <input className="hr-input" value={sectionName} onChange={(e) => setSectionName(e.target.value)} placeholder="Section name" required />
        </label>
        <label className="hr-label">
          Sort Order
          <input className="hr-input" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} />
        </label>
        <button className="primary">Add Section</button>
      </form>

      <div style={{ marginTop: 20 }}>
        <h3 style={{ marginTop: 0 }}>Current Sections</h3>
        <div className="hr-grid">
          {sections.map((section) => (
            <div key={section.SectionID} className="hr-nav-link">
              {(section.SectionName || section.SectionID)} (order: {section.SortOrder ?? 0})
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 18, display: "flex", justifyContent: "flex-end" }}>
        <button className="primary" onClick={() => router.push(`/hr/tests/${testId}/questions`)}>
          Next: Select Questions
        </button>
      </div>
      {message && <div className="hr-alert">{message}</div>}
    </HrShell>
  );
}
