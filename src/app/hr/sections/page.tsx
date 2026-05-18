"use client";

import HrShell from "@/components/HrShell";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Test = { TestID: string; Title: string; TestType: string };
type Section = { SectionID: string; SectionName?: string | null; SortOrder?: number | null };

export default function SectionsHomePage() {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";
  const [tests, setTests] = useState<Test[]>([]);
  const [testId, setTestId] = useState("");
  const [sections, setSections] = useState<Section[]>([]);
  const [message, setMessage] = useState("");

  const selectedTest = useMemo(() => tests.find((t) => t.TestID === testId) ?? null, [tests, testId]);

  useEffect(() => {
    const loadTests = async () => {
      const resp = await fetch(`${baseUrl}/api/hr/tests`);
      if (resp.ok) {
        const rows = (await resp.json()) as Test[];
        setTests(rows);
        // Preserve testId from querystring if present.
        const url = new URL(window.location.href);
        const qsTestId = url.searchParams.get("testId");
        if (qsTestId) setTestId(qsTestId);
        else if (rows[0]) setTestId(rows[0].TestID);
      }
    };
    void loadTests();
  }, [baseUrl]);

  useEffect(() => {
    const loadSections = async () => {
      if (!testId) return;
      const resp = await fetch(`${baseUrl}/api/hr/sections?testId=${encodeURIComponent(testId)}`);
      if (resp.ok) setSections(await resp.json());
    };
    void loadSections();
  }, [baseUrl, testId]);

  const onDelete = async (sectionId: string) => {
    const ok = window.confirm("Delete this section?");
    if (!ok) return;
    const resp = await fetch(`${baseUrl}/api/hr/test-sections/${sectionId}`, { method: "DELETE" });
    const body = await resp.json().catch(() => null);
    if (!resp.ok) {
      setMessage(body?.error ?? "Failed to delete section");
      return;
    }
    setMessage("Section deleted");
    const reload = await fetch(`${baseUrl}/api/hr/sections?testId=${encodeURIComponent(testId)}`);
    if (reload.ok) setSections(await reload.json());
  };

  return (
    <HrShell title="Manage Sections" subtitle="Organize your tests by adding sections and mapping questions.">
      <div className="hr-grid" style={{ marginBottom: 32 }}>
        <div className="hr-card" style={{ display: "grid", gap: 16 }}>
          <label className="hr-label">
            Select Test to Manage
            <select className="hr-select" value={testId} onChange={(e) => setTestId(e.target.value)}>
              {tests.map((t) => (
                <option key={t.TestID} value={t.TestID}>
                  {t.Title} ({t.TestType})
                </option>
              ))}
            </select>
          </label>

          <div className="hr-actions">
            <Link
              href={testId ? `/hr/sections/create?testId=${encodeURIComponent(testId)}` : "/hr/sections/create"}
              className="btn btn-primary"
            >
              <span>➕</span> Create New Section
            </Link>
            {selectedTest && (
              <span style={{ fontSize: 14, color: "var(--text-muted)" }}>
                Managing: <strong>{selectedTest.Title}</strong>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="hr-table-container">
        <table className="hr-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Section Name</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sections.length === 0 ? (
              <tr>
                <td colSpan={3}>
                  <div className="hr-empty">No sections defined for this test yet.</div>
                </td>
              </tr>
            ) : (
              sections.map((s) => (
                <tr key={s.SectionID}>
                  <td style={{ width: 60 }}>
                    <span className="timer-badge" style={{ fontSize: 12, padding: "2px 10px" }}>
                      #{s.SortOrder ?? "-"}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600 }}>{s.SectionName ?? "Unnamed Section"}</td>
                  <td>
                    <div className="hr-actions" style={{ justifyContent: "flex-end" }}>
                      <Link href={`/hr/sections/${s.SectionID}/questions`} className="btn btn-secondary btn-sm">
                        <span>❓</span> Questions
                      </Link>
                      <Link href={`/hr/sections/${s.SectionID}/edit?testId=${encodeURIComponent(testId)}`} className="btn btn-secondary btn-sm">
                        Edit
                      </Link>
                      <button 
                        className="btn btn-danger btn-sm" 
                        type="button" 
                        onClick={() => void onDelete(s.SectionID)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {message && <div className="hr-alert"><span>ℹ️</span> {message}</div>}
    </HrShell>
  );
}

