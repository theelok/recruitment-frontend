"use client";

import HrShell from "@/components/HrShell";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type Role = { RoleID: string; RoleName: string };
type OptionInput = { text: string; isCorrect: boolean };

export default function EditQuestionPage() {
  const router = useRouter();
  const params = useParams<{ questionId: string }>();
  const questionId = params.questionId;
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";
  const [roles, setRoles] = useState<Role[]>([]);
  const [roleId, setRoleId] = useState("");
  const [question, setQuestion] = useState("");
  const [questionType, setQuestionType] = useState("MCQ");
  const [options, setOptions] = useState<OptionInput[]>([{ text: "", isCorrect: false }, { text: "", isCorrect: false }]);
  const [message, setMessage] = useState("");
  const isMcq = useMemo(() => questionType.toLowerCase().includes("mcq"), [questionType]);

  useEffect(() => {
    const load = async () => {
      const [rolesResp, questionResp] = await Promise.all([
        fetch(`${baseUrl}/api/hr/roles`),
        fetch(`${baseUrl}/api/hr/questions/${questionId}`),
      ]);
      if (rolesResp.ok) setRoles(await rolesResp.json());
      if (questionResp.ok) {
        const body = await questionResp.json();
        setRoleId(body.roleId ?? "");
        setQuestion(body.question ?? "");
        setQuestionType(body.questionType ?? "MCQ");
        const mcq = String(body.questionType ?? "").toLowerCase().includes("mcq");
        if (mcq) {
          const mapped = Array.isArray(body.options)
            ? body.options.map((x: { OptionText?: string; optionText?: string; IsCorrect?: boolean; isCorrect?: boolean }) => ({
                text: String(x.OptionText ?? x.optionText ?? ""),
                isCorrect: Boolean(x.IsCorrect ?? x.isCorrect ?? false),
              }))
            : [];
          setOptions(mapped.length >= 2 ? mapped : [{ text: "", isCorrect: false }, { text: "", isCorrect: false }]);
        }
      }
    };
    void load();
  }, [baseUrl, questionId]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const payload = isMcq
      ? {
          roleId,
          question,
          questionType,
          options: options.filter((o) => o.text.trim()).map((o) => ({ optionText: o.text.trim(), isCorrect: o.isCorrect })),
        }
      : { roleId, question, questionType };
    const response = await fetch(`${baseUrl}/api/hr/questions/${questionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setMessage(body?.error ?? "Failed to update question");
      return;
    }
    router.push("/hr/questions");
  };

  return (
    <HrShell title="Edit Question" subtitle="Update selected question.">
      <form onSubmit={onSubmit} className="hr-grid">
        <label className="hr-label">Role
          <select className="hr-select" value={roleId} onChange={(e) => setRoleId(e.target.value)} required>
            <option value="">Select role</option>
            {roles.map((role) => <option key={role.RoleID} value={role.RoleID}>{role.RoleName}</option>)}
          </select>
        </label>
        <label className="hr-label">Question
          <textarea className="hr-textarea" value={question} onChange={(e) => setQuestion(e.target.value)} required />
        </label>
        <label className="hr-label">Type
          <select className="hr-select" value={questionType} onChange={(e) => setQuestionType(e.target.value)}>
            <option value="MCQ">MCQ</option>
            <option value="TEXT">Text</option>
          </select>
        </label>
        {isMcq ? (
          <div className="hr-grid">
            {options.map((opt, index) => (
              <div key={index} style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: 8 }}>
                <input className="hr-input" value={opt.text} onChange={(e) => setOptions((prev) => prev.map((x, i) => i === index ? { ...x, text: e.target.value } : x))} />
                <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input type="checkbox" checked={opt.isCorrect} onChange={(e) => setOptions((prev) => prev.map((x, i) => i === index ? { ...x, isCorrect: e.target.checked } : x))} />
                  Correct
                </label>
                <button type="button" className="hr-btn-secondary" onClick={() => setOptions((prev) => prev.length <= 2 ? prev : prev.filter((_, i) => i !== index))}>Remove</button>
              </div>
            ))}
            <button type="button" className="hr-btn-secondary" onClick={() => setOptions((prev) => [...prev, { text: "", isCorrect: false }])}>Add Option</button>
          </div>
        ) : null}
        <button className="primary">Update Question</button>
      </form>
      {message && <div className="hr-alert">{message}</div>}
    </HrShell>
  );
}
