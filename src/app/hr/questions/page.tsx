"use client";

import { useEffect, useState } from "react";
import HrShell from "@/components/HrShell";
import Link from "next/link";

type Question = { QuestionID: string; Question: string; QuestionType: string; RoleID: string };

export default function HrQuestionsPage() {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);

  const loadQuestions = async () => {
    const response = await fetch(`${baseUrl}/api/hr/questions`);
    if (response.ok) {
      setQuestions(await response.json());
    }
  };

  useEffect(() => {
    void loadQuestions();
  }, [baseUrl]);

  const deleteQuestion = async (questionId: string) => {
    const confirmed = window.confirm("Delete this question?");
    if (!confirmed) return;
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${baseUrl}/api/hr/questions/${questionId}`, {
        method: "DELETE",
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(body?.error ?? "Failed to delete question");
        return;
      }
      setMessage("Question deleted");
      await loadQuestions();
    } finally {
      setLoading(false);
    }
  };

  return (
    <HrShell title="Question Bank" subtitle="Manage role-based questions and answer keys for your tests.">
      <div className="hr-actions" style={{ marginBottom: 24 }}>
        <Link href="/hr/questions/create" className="btn btn-primary">
          <span>➕</span> Create New Question
        </Link>
      </div>

      <div className="hr-table-container">
        <table className="hr-table">
          <thead>
            <tr>
              <th>Question Content</th>
              <th>Type</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {questions.length === 0 ? (
              <tr>
                <td colSpan={3}>
                  <div className="hr-empty">No questions found. Build your bank by adding new questions.</div>
                </td>
              </tr>
            ) : (
              questions.map((q) => (
                <tr key={q.QuestionID}>
                  <td style={{ maxWidth: 400 }}>
                    <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {q.Question}
                    </div>
                  </td>
                  <td>
                    <span className="timer-badge" style={{ fontSize: 11, padding: "2px 8px" }}>
                      {q.QuestionType}
                    </span>
                  </td>
                  <td>
                    <div className="hr-actions" style={{ justifyContent: "flex-end" }}>
                      <Link href={`/hr/questions/${q.QuestionID}/edit`} className="btn btn-secondary btn-sm">
                        Edit
                      </Link>
                      <button 
                        className="btn btn-danger btn-sm" 
                        type="button" 
                        onClick={() => void deleteQuestion(q.QuestionID)}
                        disabled={loading}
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
