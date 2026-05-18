"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import HrShell from "@/components/HrShell";

type Section = { SectionID: string; SectionName?: string | null };
type Question = { QuestionID: string; Question: string; Title?: string | null };
type Test = { TestID: string; Title: string; RoleTest?: { RoleID: string }[] };
type Role = { RoleID: string; RoleName: string };

export default function TestQuestionsPage() {
  const params = useParams<{ testId: string }>();
  const testId = params.testId;
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";

  const [testTitle, setTestTitle] = useState(testId);
  const [roleNameFilter, setRoleNameFilter] = useState<string>("");
  const [roleIdFilter, setRoleIdFilter] = useState<string>("");
  const [sections, setSections] = useState<Section[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [sectionId, setSectionId] = useState("");
  const [questionId, setQuestionId] = useState("");
  const [sortOrder, setSortOrder] = useState(1);
  const [score, setScore] = useState(1);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const load = async () => {
      const [testsResp, sectionsResp, rolesResp] = await Promise.all([
        fetch(`${baseUrl}/api/hr/tests`),
        fetch(`${baseUrl}/api/hr/sections?testId=${encodeURIComponent(testId)}`),
        fetch(`${baseUrl}/api/hr/roles`),
      ]);

      let selectedRoleName = "";
      let selectedRoleId = "";
      if (testsResp.ok) {
        const tests = (await testsResp.json()) as Test[];
        const selected = tests.find((t) => t.TestID === testId);
        if (selected) {
          setTestTitle(selected.Title);
          if (selected.RoleTest && selected.RoleTest.length === 1) {
            selectedRoleId = selected.RoleTest[0].RoleID;
            setRoleIdFilter(selectedRoleId);
            if (rolesResp.ok) {
              const roles = (await rolesResp.json()) as Role[];
              selectedRoleName = roles.find((r) => r.RoleID === selectedRoleId)?.RoleName ?? "";
              setRoleNameFilter(selectedRoleName);
            }
          } else if (selected.RoleTest && selected.RoleTest.length > 1) {
            setMessage("This test has multiple roles linked. Question list is not filtered.");
          }
        }
      }
      if (sectionsResp.ok) setSections(await sectionsResp.json());

      const questionsUrl = selectedRoleId
        ? `${baseUrl}/api/hr/questions?roleId=${encodeURIComponent(selectedRoleId)}`
        : `${baseUrl}/api/hr/questions`;
      const questionsResp = await fetch(questionsUrl);
      if (questionsResp.ok) setQuestions(await questionsResp.json());
    };
    void load();
  }, [testId, baseUrl]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage("");
    const response = await fetch(`${baseUrl}/api/hr/test-questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId,
        questionId,
        sortOrder,
        score,
      }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setMessage(body?.error ?? "Failed to attach question");
      return;
    }
    setMessage(`Question ${body.status}`);
  };

  return (
    <HrShell title="Step 3 - Select Questions" subtitle={`Test: ${testTitle}`}>
      {roleNameFilter && <div className="hr-alert">Filtered by role: {roleNameFilter}</div>}
      <form onSubmit={onSubmit} className="hr-grid" style={{ maxWidth: 760 }}>
        <label className="hr-label">
          Section
          <select className="hr-select" value={sectionId} onChange={(e) => setSectionId(e.target.value)} required>
            <option value="">Select section</option>
            {sections.map((section) => (
              <option key={section.SectionID} value={section.SectionID}>
                {section.SectionName || section.SectionID}
              </option>
            ))}
          </select>
        </label>
        <label className="hr-label">
          Question
          <select className="hr-select" value={questionId} onChange={(e) => setQuestionId(e.target.value)} required>
            <option value="">Select question</option>
            {questions.map((question) => (
              <option key={question.QuestionID} value={question.QuestionID}>
                {(question.Title || question.Question).slice(0, 90)}
              </option>
            ))}
          </select>
        </label>
        <label className="hr-label">
          Question Order
          <input className="hr-input" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} />
        </label>
        <label className="hr-label">
          Score
          <input className="hr-input" type="number" min={1} value={score} onChange={(e) => setScore(Number(e.target.value))} />
        </label>
        <button className="primary">Attach Question</button>
      </form>
      {message && <div className="hr-alert">{message}</div>}
    </HrShell>
  );
}
