"use client";

import HrShell from "@/components/HrShell";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type OptionInput = { text: string; isCorrect: boolean };
type Role = { RoleID: string; RoleName: string };

export default function CreateQuestionPage() {
  const router = useRouter();
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";
  const [roles, setRoles] = useState<Role[]>([]);
  const [roleId, setRoleId] = useState("");
  const [question, setQuestion] = useState("");
  const [questionType, setQuestionType] = useState("MCQ");
  const [options, setOptions] = useState<OptionInput[]>([{ text: "", isCorrect: false }, { text: "", isCorrect: false }]);
  const [message, setMessage] = useState("");

  const isMcq = useMemo(() => questionType.toLowerCase().includes("mcq"), [questionType]);

  useEffect(() => {
    const loadRoles = async () => {
      const response = await fetch(`${baseUrl}/api/hr/roles`);
      if (!response.ok) return;
      const rows = (await response.json()) as Role[];
      setRoles(rows);
      if (rows[0]) setRoleId(rows[0].RoleID);
    };
    void loadRoles();
  }, [baseUrl]);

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
    const response = await fetch(`${baseUrl}/api/hr/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setMessage(body?.error ?? "Failed to create question");
      return;
    }
    router.push("/hr/questions");
  };

  return (
    <HrShell title="Create Question" subtitle="Define a new question for your assessment question bank.">
      <div className="hr-grid" style={{ maxWidth: 800 }}>
        <form onSubmit={onSubmit} className="hr-card" style={{ display: "grid", gap: 24 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <label className="hr-label">
              Target Job Role
              <select className="hr-select" value={roleId} onChange={(e) => setRoleId(e.target.value)} required>
                <option value="">Select role...</option>
                {roles.map((role) => <option key={role.RoleID} value={role.RoleID}>{role.RoleName}</option>)}
              </select>
            </label>

            <label className="hr-label">
              Question Type
              <select className="hr-select" value={questionType} onChange={(e) => setQuestionType(e.target.value)}>
                <option value="MCQ">Multiple Choice (MCQ)</option>
                <option value="TEXT">Short Text / Open Ended</option>
              </select>
            </label>
          </div>

          <label className="hr-label">
            Question Content
            <textarea 
              className="hr-textarea" 
              value={question} 
              onChange={(e) => setQuestion(e.target.value)} 
              placeholder="Enter the question text here..."
              required 
            />
          </label>

          {isMcq ? (
            <div style={{ display: "grid", gap: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-main)" }}>Answer Options</div>
              {options.map((opt, index) => (
                <div key={index} style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: 12, alignItems: "center" }}>
                  <input 
                    className="hr-input" 
                    value={opt.text} 
                    onChange={(e) => setOptions((prev) => prev.map((x, i) => i === index ? { ...x, text: e.target.value } : x))} 
                    placeholder={`Option ${index + 1}`}
                  />
                  <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                    <input 
                      type="checkbox" 
                      style={{ width: 18, height: 18, accentColor: "var(--primary)" }}
                      checked={opt.isCorrect} 
                      onChange={(e) => setOptions((prev) => prev.map((x, i) => i === index ? { ...x, isCorrect: e.target.checked } : x))} 
                    />
                    Correct
                  </label>
                  <button 
                    type="button" 
                    className="btn btn-danger btn-sm" 
                    onClick={() => setOptions((prev) => prev.length <= 2 ? prev : prev.filter((_, i) => i !== index))}
                    title="Remove Option"
                  >
                    🗑️
                  </button>
                </div>
              ))}
              <div>
                <button 
                  type="button" 
                  className="btn btn-secondary btn-sm" 
                  onClick={() => setOptions((prev) => [...prev, { text: "", isCorrect: false }])}
                >
                  <span>➕</span> Add Another Option
                </button>
              </div>
            </div>
          ) : null}

          <div className="hr-actions" style={{ marginTop: 12, paddingTop: 20, borderTop: "1px solid var(--border)" }}>
            <button className="btn btn-primary" type="submit">
              <span>💾</span> Save Question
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
