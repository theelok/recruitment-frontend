"use client";

import HrShell from "@/components/HrShell";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type Section = { SectionID: string; TestID: string; SectionName?: string | null };
type Test = { TestID: string; Title: string; RoleTest?: { RoleID: string }[] };
type Role = { RoleID: string; RoleName: string };
type Question = { QuestionID: string; Question: string };
type TestQuestion = { TestQuestionID: string; QuestionID: string; SortOrder?: number | null; Score?: number | null };

export default function SectionQuestionsPage() {
  const params = useParams<{ sectionId: string }>();
  const sectionId = params.sectionId;
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";

  const [section, setSection] = useState<Section | null>(null);
  const [testTitle, setTestTitle] = useState("");
  const [roleNameFilter, setRoleNameFilter] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [mapped, setMapped] = useState<TestQuestion[]>([]);
  const [questionId, setQuestionId] = useState("");
  const [sortOrder, setSortOrder] = useState(1);
  const [score, setScore] = useState(1);
  const [message, setMessage] = useState("");

  const mappedQuestionIds = useMemo(() => new Set(mapped.map((m) => m.QuestionID)), [mapped]);

  const load = async () => {
    const sectionResp = await fetch(`${baseUrl}/api/hr/test-sections/${sectionId}`);
    if (!sectionResp.ok) return;
    const sectionBody = await sectionResp.json();
    const sec: Section = {
      SectionID: sectionBody.SectionID ?? sectionBody.sectionId ?? sectionId,
      TestID: sectionBody.TestID ?? sectionBody.testId ?? "",
      SectionName: sectionBody.SectionName ?? sectionBody.sectionName ?? null,
    };
    setSection(sec);

    const [testsResp, rolesResp, mappedResp] = await Promise.all([
      fetch(`${baseUrl}/api/hr/tests`),
      fetch(`${baseUrl}/api/hr/roles`),
      fetch(`${baseUrl}/api/hr/test-questions?sectionId=${encodeURIComponent(sectionId)}`),
    ]);
    if (mappedResp.ok) setMapped(await mappedResp.json());

    let roleId = "";
    if (testsResp.ok) {
      const tests = (await testsResp.json()) as Test[];
      const test = tests.find((t) => t.TestID === sec.TestID);
      if (test) {
        setTestTitle(test.Title);
        if (test.RoleTest?.length === 1) roleId = test.RoleTest[0].RoleID;
      }
    }
    if (rolesResp.ok && roleId) {
      const roles = (await rolesResp.json()) as Role[];
      const rn = roles.find((r) => r.RoleID === roleId)?.RoleName ?? "";
      setRoleNameFilter(rn);
    }

    const qUrl = roleId
      ? `${baseUrl}/api/hr/questions?roleId=${encodeURIComponent(roleId)}`
      : `${baseUrl}/api/hr/questions`;
    const qResp = await fetch(qUrl);
    if (qResp.ok) setQuestions(await qResp.json());
  };

  useEffect(() => {
    void load();
  }, [sectionId]);

  const attach = async (e: FormEvent) => {
    e.preventDefault();
    setMessage("");
    const resp = await fetch(`${baseUrl}/api/hr/test-questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionId, questionId, sortOrder, score }),
    });
    const body = await resp.json().catch(() => null);
    if (!resp.ok) {
      setMessage(body?.error ?? "Failed to attach question");
      return;
    }
    setMessage(`Question ${body.status}`);
    await load();
  };

  const removeMapping = async (testQuestionId: string) => {
    const ok = window.confirm("Remove this question from section?");
    if (!ok) return;
    const resp = await fetch(`${baseUrl}/api/hr/test-questions/${testQuestionId}`, { method: "DELETE" });
    const body = await resp.json().catch(() => null);
    if (!resp.ok) {
      setMessage(body?.error ?? "Failed to remove mapping");
      return;
    }
    setMessage("Removed");
    await load();
  };

  return (
    <HrShell
      title="Select Questions"
      subtitle={`Section: ${section?.SectionName ?? sectionId}  |  Test: ${testTitle || section?.TestID || ""}`}
    >
      {roleNameFilter && <div className="hr-alert">Filtered by role: {roleNameFilter}</div>}

      <form onSubmit={attach} className="hr-grid" style={{ maxWidth: 880 }}>
        <label className="hr-label">
          Question
          <select className="hr-select" value={questionId} onChange={(e) => setQuestionId(e.target.value)} required>
            <option value="">Select question</option>
            {questions.map((q) => (
              <option key={q.QuestionID} value={q.QuestionID} disabled={mappedQuestionIds.has(q.QuestionID)}>
                {mappedQuestionIds.has(q.QuestionID) ? "[Added] " : ""}{q.Question.slice(0, 90)}
              </option>
            ))}
          </select>
        </label>
        <label className="hr-label">
          Sort Order
          <input className="hr-input" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} />
        </label>
        <label className="hr-label">
          Score
          <input className="hr-input" type="number" min={1} value={score} onChange={(e) => setScore(Number(e.target.value))} />
        </label>
        <button className="primary">Attach Question</button>
      </form>

      <hr style={{ margin: "18px 0", borderColor: "var(--border)" }} />

      <div className="hr-grid">
        <h3 style={{ margin: 0 }}>Current Mappings</h3>
        {mapped.map((m) => (
          <div key={m.TestQuestionID} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "center" }}>
            <span>
              <strong>QuestionID</strong>: {m.QuestionID} | order: {m.SortOrder ?? 0} | score: {m.Score ?? 1}
            </span>
            <button className="hr-btn-secondary" type="button" onClick={() => void removeMapping(m.TestQuestionID)}>
              Remove
            </button>
          </div>
        ))}
      </div>

      {message && <div className="hr-alert">{message}</div>}
    </HrShell>
  );
}

