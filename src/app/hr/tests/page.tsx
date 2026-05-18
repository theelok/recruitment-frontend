"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import HrShell from "@/components/HrShell";

type Test = { TestID: string; Title: string; DurationMinutes: number; IsActive: boolean; RoleTest?: { RoleID: string }[] };

export default function HrTestsPage() {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";
  const [tests, setTests] = useState<Test[]>([]);
  const [message, setMessage] = useState("");

  const load = async () => {
    const testsResp = await fetch(`${baseUrl}/api/hr/tests`);
    if (testsResp.ok) setTests(await testsResp.json());
  };

  useEffect(() => {
    void load();
  }, [baseUrl]);

  const onDelete = async (testId: string) => {
    const confirmed = window.confirm("Delete this test?");
    if (!confirmed) return;
    const response = await fetch(`${baseUrl}/api/hr/tests/${testId}`, { method: "DELETE" });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setMessage(body?.error ?? "Failed to delete test");
      return;
    }
    setMessage("Test deleted");
    await load();
  };

  return (
    <HrShell title="Tests" subtitle="Create, edit, and manage assessments in the unified test builder.">
      <div className="hr-actions" style={{ marginBottom: 24 }}>
        <Link href="/hr/tests/new" className="btn btn-primary">
          <span>➕</span> Create test
        </Link>
      </div>

      <div className="hr-table-container">
        <table className="hr-table">
          <thead>
            <tr>
              <th>Test Title</th>
              <th>Duration</th>
              <th>Status</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tests.length === 0 ? (
              <tr>
                <td colSpan={4}>
                  <div className="hr-empty">No tests available. Start by creating your first assessment.</div>
                </td>
              </tr>
            ) : (
              tests.map((test) => (
                <tr key={test.TestID}>
                  <td style={{ fontWeight: 600 }}>{test.Title}</td>
                  <td style={{ color: "var(--text-muted)", fontSize: 14 }}>
                    {test.DurationMinutes} mins
                  </td>
                  <td>
                    <span 
                      style={{ 
                        display: "inline-flex", 
                        alignItems: "center", 
                        gap: 4, 
                        fontSize: 12, 
                        fontWeight: 600,
                        color: test.IsActive ? "var(--success)" : "var(--text-muted)"
                      }}
                    >
                      <span style={{ width: 8, height: 8, borderRadius: "50%", background: "currentColor" }}></span>
                      {test.IsActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <div className="hr-actions" style={{ justifyContent: "flex-end" }}>
                      <Link href={`/hr/tests/${test.TestID}/builder`} className="btn btn-primary btn-sm">
                        Open builder
                      </Link>
                      <button 
                        className="btn btn-danger btn-sm" 
                        type="button" 
                        onClick={() => void onDelete(test.TestID)}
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
