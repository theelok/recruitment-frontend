"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

type Role = { RoleID: string; RoleName: string };
type OptionInput = { text: string; isCorrect: boolean };

type BuilderQuestion = {
  testQuestionId: string;
  questionId: string;
  sortOrder: number;
  score: number;
  question: string;
  questionType: string;
  options?: { OptionID?: string; OptionText: string; IsCorrect: boolean }[];
};

type BuilderSection = {
  sectionId: string;
  sectionName: string;
  sectionType: string;
  sortOrder: number;
  weight: number;
  questions: BuilderQuestion[];
};

type BankQuestion = {
  QuestionID: string;
  Title?: string;
  Question: string;
  QuestionType: string;
  RoleID: string;
};

type TestBuilderProps = {
  testId?: string;
};

const QUESTION_TYPES = [
  { value: "MCQ", label: "Multiple choice" },
  { value: "MULTI_SELECT", label: "Multiple select" },
  { value: "TEXT", label: "Open-ended" },
  { value: "Short answer", label: "Short answer" },
];

function isMcqQuestionType(questionType: string) {
  const t = questionType.toLowerCase();
  return t.includes("mcq") || t.includes("multi") || t.includes("choice");
}

type ApiSectionPayload = {
  sectionId: string;
  sectionName?: string;
  sectionType?: string;
  sortOrder?: number;
  weight?: number;
  questions?: BuilderQuestion[];
};

function mapApiSections(body: { sections?: ApiSectionPayload[] }): BuilderSection[] {
  return (body.sections ?? []).map((s) => ({
      sectionId: s.sectionId,
      sectionName: s.sectionName ?? "Untitled section",
      sectionType: s.sectionType ?? "",
      sortOrder: s.sortOrder ?? 0,
      weight: s.weight ?? 1,
      questions: (s.questions ?? []).map((q) => ({
        testQuestionId: q.testQuestionId,
        questionId: q.questionId,
        sortOrder: q.sortOrder ?? 0,
        score: q.score ?? 1,
        question: q.question ?? "",
        questionType: q.questionType ?? "MCQ",
        options: Array.isArray(q.options)
          ? q.options.map((o: { OptionText?: string; optionText?: string; IsCorrect?: boolean; isCorrect?: boolean }) => ({
              OptionText: o.OptionText ?? o.optionText ?? "",
              IsCorrect: o.IsCorrect ?? o.isCorrect ?? false,
            }))
          : undefined,
      })),
    }),
  );
}

export default function TestBuilder({ testId: initialTestId }: TestBuilderProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";

  const [testId, setTestId] = useState(initialTestId ?? "");
  const [initialLoading, setInitialLoading] = useState(!!initialTestId);
  const [sectionsRefreshing, setSectionsRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const initialLoadDone = useRef(false);

  const [title, setTitle] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [passScore, setPassScore] = useState(70);
  const [isActive, setIsActive] = useState(true);

  const [roles, setRoles] = useState<Role[]>([]);
  const [roleId, setRoleId] = useState("");
  const [newRoleName, setNewRoleName] = useState("");
  const [showNewRole, setShowNewRole] = useState(false);

  const [sections, setSections] = useState<BuilderSection[]>([]);
  const [dragSectionId, setDragSectionId] = useState<string | null>(null);
  const [dragQuestion, setDragQuestion] = useState<{ sectionId: string; testQuestionId: string } | null>(null);

  const [bankOpen, setBankOpen] = useState(false);
  const [bankSectionId, setBankSectionId] = useState("");
  const [bankSearch, setBankSearch] = useState("");
  const [bankTypeFilter, setBankTypeFilter] = useState("");
  const [bankQuestions, setBankQuestions] = useState<BankQuestion[]>([]);

  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [draftQuestion, setDraftQuestion] = useState("");
  const [draftType, setDraftType] = useState("MCQ");
  const [draftOptions, setDraftOptions] = useState<OptionInput[]>([
    { text: "", isCorrect: false },
    { text: "", isCorrect: false },
  ]);
  const [candidateName, setCandidateName] = useState("");
  const [expireInMinutes, setExpireInMinutes] = useState(1440);
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [launchUrl, setLaunchUrl] = useState("");

  const isMcqDraft = useMemo(
    () => draftType === "MCQ" || draftType === "MULTI_SELECT",
    [draftType],
  );

  const usedQuestionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of sections) {
      for (const q of s.questions) ids.add(q.questionId);
    }
    return ids;
  }, [sections]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3200);
  };

  const loadRoles = useCallback(async () => {
    const resp = await fetch(`${baseUrl}/api/hr/roles`);
    if (resp.ok) setRoles(await resp.json());
  }, [baseUrl]);

  const applyTestMetadata = useCallback((body: { test?: Record<string, unknown>; Test?: Record<string, unknown> }) => {
    const t = body.test ?? body.Test ?? {};
    setTitle(String(t.Title ?? t.title ?? ""));
    setDurationMinutes(Number(t.DurationMinutes ?? t.durationMinutes ?? 30));
    setIsActive(Boolean(t.IsActive ?? t.isActive ?? true));
    const rt = t.RoleTest ?? t.roleTest;
    if (Array.isArray(rt) && rt[0]) {
      const first = rt[0] as { RoleID?: string; roleId?: string };
      setRoleId(first.RoleID ?? first.roleId ?? "");
    }
  }, []);

  const refreshSectionsOnly = useCallback(async () => {
    if (!testId) return;
    setSectionsRefreshing(true);
    const resp = await fetch(`${baseUrl}/api/hr/tests/${testId}`);
    if (resp.ok) {
      const body = await resp.json();
      setSections(mapApiSections(body));
    }
    setSectionsRefreshing(false);
  }, [baseUrl, testId]);

  const loadInitialTest = useCallback(async () => {
    if (!testId) return;
    setInitialLoading(true);
    const resp = await fetch(`${baseUrl}/api/hr/tests/${testId}`);
    if (!resp.ok) {
      showToast("Failed to load test");
      setInitialLoading(false);
      return;
    }
    const body = await resp.json();
    applyTestMetadata(body);
    setSections(mapApiSections(body));
    setInitialLoading(false);
  }, [applyTestMetadata, baseUrl, testId]);

  const fetchBuilderQuestion = useCallback(
    async (
      questionId: string,
      testQuestionId: string,
      sortOrder: number,
      score: number,
    ): Promise<BuilderQuestion | null> => {
      const resp = await fetch(`${baseUrl}/api/hr/questions/${questionId}`);
      if (!resp.ok) return null;
      const detail = await resp.json();
      const questionType = detail.questionType ?? "MCQ";
      const mcq = isMcqQuestionType(questionType);
      return {
        testQuestionId,
        questionId,
        sortOrder,
        score,
        question: detail.question ?? "",
        questionType,
        options:
          mcq && Array.isArray(detail.options)
            ? detail.options.map(
                (o: { optionText?: string; OptionText?: string; isCorrect?: boolean; IsCorrect?: boolean }) => ({
                  OptionText: o.optionText ?? o.OptionText ?? "",
                  IsCorrect: o.isCorrect ?? o.IsCorrect ?? false,
                }),
              )
            : undefined,
      };
    },
    [baseUrl],
  );

  const appendQuestionToSection = useCallback((sectionId: string, question: BuilderQuestion) => {
    setSections((prev) =>
      prev.map((s) => (s.sectionId === sectionId ? { ...s, questions: [...s.questions, question] } : s)),
    );
  }, []);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  useEffect(() => {
    if (!testId) {
      setInitialLoading(false);
      return;
    }
    if (initialLoadDone.current) return;
    initialLoadDone.current = true;
    void loadInitialTest();
  }, [testId, loadInitialTest]);

  const saveTestMetadata = async (): Promise<string | null> => {
    if (!title.trim()) {
      showToast("Test title is required");
      return null;
    }
    setSaving(true);
    const payload = {
      title: title.trim(),
      durationMinutes,
      isActive,
      roleId: roleId || null,
    };
    const resp = testId
      ? await fetch(`${baseUrl}/api/hr/tests/${testId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      : await fetch(`${baseUrl}/api/hr/tests`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
    const body = await resp.json().catch(() => null);
    setSaving(false);
    if (!resp.ok) {
      showToast(body?.error ?? "Failed to save test");
      return null;
    }
    const id = testId || body.testId;
    if (!testId && id) {
      setTestId(id);
      window.history.replaceState(null, "", `/hr/tests/${id}/builder`);
    }
    showToast("Test saved");
    return id ?? testId;
  };

  const createRole = async () => {
    if (!newRoleName.trim()) return;
    const resp = await fetch(`${baseUrl}/api/hr/roles`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleName: newRoleName.trim() }),
    });
    const body = await resp.json().catch(() => null);
    if (!resp.ok) {
      showToast(body?.error ?? "Failed to create role");
      return;
    }
    await loadRoles();
    const id = body.roleId ?? body.RoleID;
    if (id) setRoleId(id);
    setNewRoleName("");
    setShowNewRole(false);
    showToast("Role created");
  };

  const addSection = async () => {
    const id = await saveTestMetadata();
    if (!id) return;
    const sortOrder = sections.length;
    const resp = await fetch(`${baseUrl}/api/hr/test-sections`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        testId: id,
        sectionName: `Section ${sortOrder + 1}`,
        sectionType: "",
        weight: 1,
        sortOrder,
      }),
    });
    const body = await resp.json().catch(() => null);
    if (!resp.ok) {
      showToast(body?.error ?? "Failed to add section");
      return;
    }
    const sectionId = body.sectionId ?? body.SectionID;
    if (sectionId) {
      setSections((prev) => [
        ...prev,
        {
          sectionId,
          sectionName: `Section ${sortOrder + 1}`,
          sectionType: "",
          sortOrder,
          weight: 1,
          questions: [],
        },
      ]);
    } else {
      await refreshSectionsOnly();
    }
    showToast("Section added");
  };

  const updateSection = async (section: BuilderSection) => {
    if (!testId) return;
    await fetch(`${baseUrl}/api/hr/test-sections/${section.sectionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        testId,
        sectionName: section.sectionName,
        sectionType: section.sectionType,
        weight: section.weight,
        sortOrder: section.sortOrder,
      }),
    });
  };

  const deleteSection = async (sectionId: string) => {
    if (!window.confirm("Delete this section and all its questions?")) return;
    const resp = await fetch(`${baseUrl}/api/hr/test-sections/${sectionId}`, { method: "DELETE" });
    if (!resp.ok) {
      showToast("Failed to delete section");
      return;
    }
    setSections((prev) => prev.filter((s) => s.sectionId !== sectionId));
    showToast("Section deleted");
  };

  const persistSectionOrder = async (ordered: BuilderSection[]) => {
    if (!testId) return;
    await Promise.all(
      ordered.map((s, index) =>
        fetch(`${baseUrl}/api/hr/test-sections/${s.sectionId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testId,
            sectionName: s.sectionName,
            sectionType: s.sectionType,
            weight: s.weight,
            sortOrder: index,
          }),
        }),
      ),
    );
    setSections(ordered.map((s, i) => ({ ...s, sortOrder: i })));
  };

  const openBank = async (sectionId: string) => {
    setBankSectionId(sectionId);
    setBankOpen(true);
    const url = roleId
      ? `${baseUrl}/api/hr/questions?roleId=${encodeURIComponent(roleId)}`
      : `${baseUrl}/api/hr/questions`;
    const resp = await fetch(url);
    if (resp.ok) setBankQuestions(await resp.json());
  };

  const filteredBank = useMemo(() => {
    return bankQuestions.filter((q) => {
      if (bankTypeFilter && !q.QuestionType.toLowerCase().includes(bankTypeFilter.toLowerCase())) {
        return false;
      }
      if (!bankSearch.trim()) return true;
      const hay = `${q.Title ?? ""} ${q.Question}`.toLowerCase();
      return hay.includes(bankSearch.toLowerCase());
    });
  }, [bankQuestions, bankSearch, bankTypeFilter]);

  const attachFromBank = async (questionId: string) => {
    const section = sections.find((s) => s.sectionId === bankSectionId);
    if (!section) return;
    if (usedQuestionIds.has(questionId)) {
      showToast("Question already in this test");
      return;
    }
    const resp = await fetch(`${baseUrl}/api/hr/test-questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId: bankSectionId,
        questionId,
        sortOrder: section.questions.length,
        score: 1,
      }),
    });
    if (!resp.ok) {
      const body = await resp.json().catch(() => null);
      showToast(body?.error ?? "Failed to add question");
      return;
    }
    const attachBody = await resp.json().catch(() => null);
    const testQuestionId = attachBody?.testQuestionId ?? attachBody?.TestQuestionID;
    const bankQ = bankQuestions.find((q) => q.QuestionID === questionId);
    if (testQuestionId && bankQ) {
      appendQuestionToSection(bankSectionId, {
        testQuestionId,
        questionId,
        sortOrder: section.questions.length,
        score: 1,
        question: bankQ.Question,
        questionType: bankQ.QuestionType,
      });
    } else {
      await refreshSectionsOnly();
    }
    showToast("Question added from bank");
  };

  const startNewQuestion = (sectionId: string) => {
    setEditingQuestionId(`new:${sectionId}`);
    setDraftQuestion("");
    setDraftType("MCQ");
    setDraftOptions([
      { text: "", isCorrect: false },
      { text: "", isCorrect: false },
    ]);
  };

  const saveNewQuestion = async (sectionId: string) => {
    if (!roleId) {
      showToast("Assign a role before adding questions");
      return;
    }
    if (!draftQuestion.trim()) {
      showToast("Question text is required");
      return;
    }
    const payload = isMcqDraft
      ? {
          roleId,
          question: draftQuestion.trim(),
          questionType: draftType,
          options: draftOptions
            .filter((o) => o.text.trim())
            .map((o) => ({ optionText: o.text.trim(), isCorrect: o.isCorrect })),
        }
      : {
          roleId,
          question: draftQuestion.trim(),
          questionType: draftType,
        };

    const qResp = await fetch(`${baseUrl}/api/hr/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const qBody = await qResp.json().catch(() => null);
    if (!qResp.ok) {
      showToast(qBody?.error ?? "Failed to create question");
      return;
    }
    const questionId = qBody.questionId;
    const section = sections.find((s) => s.sectionId === sectionId);
    const attachResp = await fetch(`${baseUrl}/api/hr/test-questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId,
        questionId,
        sortOrder: section?.questions.length ?? 0,
        score: 1,
      }),
    });
    if (!attachResp.ok) {
      showToast("Question created but failed to attach");
      return;
    }
    const attachBody = await attachResp.json().catch(() => null);
    const testQuestionId = attachBody?.testQuestionId ?? attachBody?.TestQuestionID;
    setEditingQuestionId(null);
    if (testQuestionId) {
      const built = await fetchBuilderQuestion(
        questionId,
        testQuestionId,
        section?.questions.length ?? 0,
        1,
      );
      if (built) {
        appendQuestionToSection(sectionId, built);
      } else {
        appendQuestionToSection(sectionId, {
          testQuestionId,
          questionId,
          sortOrder: section?.questions.length ?? 0,
          score: 1,
          question: draftQuestion.trim(),
          questionType: draftType,
          options: isMcqDraft
            ? draftOptions
                .filter((o) => o.text.trim())
                .map((o) => ({ OptionText: o.text.trim(), IsCorrect: o.isCorrect }))
            : undefined,
        });
      }
    } else {
      await refreshSectionsOnly();
    }
    showToast("Question added");
  };

  const removeQuestion = async (testQuestionId: string, sectionId: string) => {
    if (!window.confirm("Remove this question from the section?")) return;
    const resp = await fetch(`${baseUrl}/api/hr/test-questions/${testQuestionId}`, { method: "DELETE" });
    if (!resp.ok) {
      showToast("Failed to remove question");
      return;
    }
    setSections((prev) =>
      prev.map((s) =>
        s.sectionId === sectionId
          ? { ...s, questions: s.questions.filter((q) => q.testQuestionId !== testQuestionId) }
          : s,
      ),
    );
    showToast("Question removed");
  };

  const duplicateQuestion = async (q: BuilderQuestion, sectionId: string) => {
    if (!roleId) {
      showToast("Assign a role first");
      return;
    }
    const detailResp = await fetch(`${baseUrl}/api/hr/questions/${q.questionId}`);
    if (!detailResp.ok) {
      showToast("Could not load question to duplicate");
      return;
    }
    const detail = await detailResp.json();
    const qType = detail.questionType ?? q.questionType;
    const isMcq =
      qType.toLowerCase().includes("mcq") ||
      qType.toLowerCase().includes("multi") ||
      qType.toLowerCase().includes("choice");

    const payload = isMcq
      ? {
          roleId,
          question: `${detail.question ?? q.question} (copy)`,
          questionType: qType,
          options: (detail.options ?? []).map((o: { optionText?: string; OptionText?: string; isCorrect?: boolean; IsCorrect?: boolean }) => ({
            optionText: o.optionText ?? o.OptionText ?? "",
            isCorrect: o.isCorrect ?? o.IsCorrect ?? false,
          })),
        }
      : {
          roleId,
          question: `${detail.question ?? q.question} (copy)`,
          questionType: qType,
        };

    const createResp = await fetch(`${baseUrl}/api/hr/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const createBody = await createResp.json().catch(() => null);
    if (!createResp.ok) {
      showToast(createBody?.error ?? "Failed to duplicate");
      return;
    }
    const section = sections.find((s) => s.sectionId === sectionId);
    const attachResp = await fetch(`${baseUrl}/api/hr/test-questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId,
        questionId: createBody.questionId,
        sortOrder: section?.questions.length ?? 0,
        score: q.score,
      }),
    });
    if (!attachResp.ok) {
      showToast("Question duplicated but failed to attach");
      return;
    }
    const attachBody = await attachResp.json().catch(() => null);
    const testQuestionId = attachBody?.testQuestionId ?? attachBody?.TestQuestionID;
    const newQuestionId = createBody.questionId;
    if (testQuestionId && newQuestionId) {
      const built = await fetchBuilderQuestion(
        newQuestionId,
        testQuestionId,
        section?.questions.length ?? 0,
        q.score,
      );
      if (built) {
        appendQuestionToSection(sectionId, built);
      } else {
        await refreshSectionsOnly();
      }
    } else {
      await refreshSectionsOnly();
    }
    showToast("Question duplicated");
  };

  const persistQuestionOrder = async (sectionId: string, ordered: BuilderQuestion[]) => {
    await Promise.all(
      ordered.map((q, index) =>
        fetch(`${baseUrl}/api/hr/test-questions/${q.testQuestionId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sortOrder: index, score: q.score }),
        }),
      ),
    );
    setSections((prev) =>
      prev.map((s) => (s.sectionId === sectionId ? { ...s, questions: ordered.map((q, i) => ({ ...q, sortOrder: i })) } : s)),
    );
  };

  const onSectionDrop = (targetId: string) => {
    if (!dragSectionId || dragSectionId === targetId) return;
    const from = sections.findIndex((s) => s.sectionId === dragSectionId);
    const to = sections.findIndex((s) => s.sectionId === targetId);
    if (from < 0 || to < 0) return;
    const next = [...sections];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setDragSectionId(null);
    void persistSectionOrder(next);
  };

  const onQuestionDrop = (sectionId: string, targetId: string) => {
    if (!dragQuestion || dragQuestion.sectionId !== sectionId) return;
    const section = sections.find((s) => s.sectionId === sectionId);
    if (!section) return;
    const from = section.questions.findIndex((q) => q.testQuestionId === dragQuestion.testQuestionId);
    const to = section.questions.findIndex((q) => q.testQuestionId === targetId);
    if (from < 0 || to < 0) return;
    const next = [...section.questions];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setDragQuestion(null);
    void persistQuestionOrder(sectionId, next);
  };

  const generateInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!testId) {
      showToast("Save the test first");
      return;
    }
    if (!roleId) {
      showToast("Assign a role before generating invites");
      return;
    }
    const name = candidateName.trim() || "Candidate";
    const resp = await fetch(`${baseUrl}/api/hr/invites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        testId,
        candidateName: name,
        roleId,
        durationMinutes,
        expireInMinutes,
        maxAttempts,
      }),
    });
    const body = await resp.json().catch(() => null);
    if (!resp.ok) {
      showToast(body?.error ?? "Failed to generate invite");
      return;
    }
    setLaunchUrl(body.launchUrl ?? "");
    showToast("Invite link generated");
  };

  if (initialLoading) {
    return (
      <div className="builder-loading">
        <p>Loading test builder…</p>
      </div>
    );
  }

  return (
    <div className="test-builder">
      <header className="builder-topbar">
        <div className="builder-topbar-left">
          <Link href="/hr/tests" className="builder-back">
            ← Tests
          </Link>
          <input
            className="builder-title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled assessment"
          />
        </div>
        <div className="builder-topbar-actions">
          <label className="builder-active-toggle">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active
          </label>
          <button type="button" className="btn btn-secondary" onClick={() => void saveTestMetadata()} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </header>

      {!testId && (
        <div className="builder-hint">
          Save test details to unlock sections, questions, and invite links.
        </div>
      )}

      <div className="builder-scroll">
        {/* Test info */}
        <div className="builder-card">
          <h2 className="builder-card-title">Test information</h2>
          <div className="builder-form-grid">
            <div className="builder-form-row">
              <label className="hr-label">
                Duration (minutes)
                <input
                  className="hr-input"
                  type="number"
                  min={1}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                />
              </label>
              <label className="hr-label">
                Pass score (%)
                <input
                  className="hr-input"
                  type="number"
                  min={0}
                  max={100}
                  value={passScore}
                  onChange={(e) => setPassScore(Number(e.target.value))}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Role */}
        <div className="builder-card">
          <h2 className="builder-card-title">Role</h2>
          <p className="builder-card-desc">Select an existing role or create one inline. Questions are scoped to this role.</p>
          <div className="builder-form-row">
            <select className="hr-select" value={roleId} onChange={(e) => setRoleId(e.target.value)} style={{ flex: 1 }}>
              <option value="">Select role…</option>
              {roles.map((r) => (
                <option key={r.RoleID} value={r.RoleID}>
                  {r.RoleName}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-secondary" onClick={() => setShowNewRole((v) => !v)}>
              + New role
            </button>
          </div>
          {showNewRole && (
            <div className="builder-inline-create">
              <input
                className="hr-input"
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                placeholder="e.g. Frontend Developer"
              />
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void createRole()}>
                Create
              </button>
            </div>
          )}
        </div>

        {/* Sections */}
        <div className={`builder-sections-wrap${sectionsRefreshing ? " is-refreshing" : ""}`}>
          {sectionsRefreshing && (
            <div className="builder-sections-overlay" aria-hidden>
              <span className="builder-sections-spinner" />
            </div>
          )}
        {sections.map((section) => (
          <div
            key={section.sectionId}
            className="builder-section-card"
            draggable
            onDragStart={() => setDragSectionId(section.sectionId)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => onSectionDrop(section.sectionId)}
          >
            <div className="builder-section-header">
              <span className="builder-drag-handle" title="Drag to reorder">
                ⋮⋮
              </span>
              <input
                className="builder-section-title"
                value={section.sectionName}
                onChange={(e) =>
                  setSections((prev) =>
                    prev.map((s) =>
                      s.sectionId === section.sectionId ? { ...s, sectionName: e.target.value } : s,
                    ),
                  )
                }
                onBlur={() => {
                  const current = sections.find((s) => s.sectionId === section.sectionId);
                  if (current) void updateSection(current);
                }}
              />
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => void deleteSection(section.sectionId)}
              >
                Delete
              </button>
            </div>

            <label className="hr-label" style={{ marginTop: 12 }}>
              Section instructions
              <textarea
                className="hr-textarea"
                rows={2}
                value={section.sectionType}
                onChange={(e) =>
                  setSections((prev) =>
                    prev.map((s) =>
                      s.sectionId === section.sectionId ? { ...s, sectionType: e.target.value } : s,
                    ),
                  )
                }
                onBlur={() => {
                  const current = sections.find((s) => s.sectionId === section.sectionId);
                  if (current) void updateSection(current);
                }}
                placeholder="Optional instructions for this section"
              />
            </label>

            <div className="builder-questions">
              {section.questions.map((q, qi) => (
                <div
                  key={q.testQuestionId}
                  className="builder-question-card"
                  draggable
                  onDragStart={() =>
                    setDragQuestion({ sectionId: section.sectionId, testQuestionId: q.testQuestionId })
                  }
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => onQuestionDrop(section.sectionId, q.testQuestionId)}
                >
                  <div className="builder-question-header">
                    <span className="builder-drag-handle">⋮⋮</span>
                    <span className="builder-q-num">Q{qi + 1}</span>
                    <span className="builder-q-type">{q.questionType}</span>
                    <div className="builder-q-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => void duplicateQuestion(q, section.sectionId)}
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => void removeQuestion(q.testQuestionId, section.sectionId)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <p className="builder-q-text">{q.question}</p>
                  {q.options && q.options.length > 0 && (
                    <ul className="builder-q-options">
                      {q.options.map((o, i) => (
                        <li key={i} className={o.IsCorrect ? "correct" : ""}>
                          {o.OptionText}
                          {o.IsCorrect ? " ✓" : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}

              {editingQuestionId === `new:${section.sectionId}` && (
                <div className="builder-question-editor">
                  <select
                    className="hr-select"
                    value={draftType}
                    onChange={(e) => setDraftType(e.target.value)}
                  >
                    {QUESTION_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <textarea
                    className="hr-textarea"
                    value={draftQuestion}
                    onChange={(e) => setDraftQuestion(e.target.value)}
                    placeholder="Question text"
                    rows={3}
                  />
                  {isMcqDraft && (
                    <div className="builder-options-editor">
                      {draftOptions.map((opt, i) => (
                        <div key={i} className="builder-option-row">
                          <input
                            className="hr-input"
                            value={opt.text}
                            onChange={(e) =>
                              setDraftOptions((prev) =>
                                prev.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)),
                              )
                            }
                            placeholder={`Option ${i + 1}`}
                          />
                          <label>
                            <input
                              type="checkbox"
                              checked={opt.isCorrect}
                              onChange={(e) =>
                                setDraftOptions((prev) =>
                                  prev.map((x, j) => (j === i ? { ...x, isCorrect: e.target.checked } : x)),
                                )
                              }
                            />
                            Correct
                          </label>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setDraftOptions((p) => [...p, { text: "", isCorrect: false }])}
                      >
                        + Option
                      </button>
                    </div>
                  )}
                  <div className="builder-q-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => void saveNewQuestion(section.sectionId)}
                    >
                      Save question
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingQuestionId(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="builder-section-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => startNewQuestion(section.sectionId)}>
                + Add question
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void openBank(section.sectionId)}>
                Import from bank
              </button>
            </div>
          </div>
        ))}

        {testId && (
          <button type="button" className="builder-add-section" onClick={() => void addSection()}>
            + Add section
          </button>
        )}
        </div>

        {/* Invite */}
        {testId && (
          <div className="builder-card builder-invite-card">
            <h2 className="builder-card-title">Share & invite</h2>
            <p className="builder-card-desc">Generate a secure candidate link when the test is ready.</p>
            <form onSubmit={generateInvite} className="builder-invite-form">
              <label className="hr-label">
                Candidate name (used in link)
                <input
                  className="hr-input"
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  placeholder="e.g. Jane Smith"
                />
              </label>
              <div className="builder-form-row">
                <label className="hr-label">
                  Link expires (minutes)
                  <input
                    className="hr-input"
                    type="number"
                    min={1}
                    value={expireInMinutes}
                    onChange={(e) => setExpireInMinutes(Number(e.target.value))}
                  />
                </label>
                <label className="hr-label">
                  Max attempts
                  <input
                    className="hr-input"
                    type="number"
                    min={1}
                    value={maxAttempts}
                    onChange={(e) => setMaxAttempts(Number(e.target.value))}
                  />
                </label>
              </div>
              <button type="submit" className="btn btn-primary">
                Generate invite link
              </button>
            </form>
            {launchUrl && (
              <div className="builder-invite-result">
                <input className="hr-input" readOnly value={launchUrl} />
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    void navigator.clipboard.writeText(launchUrl);
                    showToast("Copied to clipboard");
                  }}
                >
                  Copy link
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Question bank modal */}
      {bankOpen && (
        <div className="builder-modal-overlay" onClick={() => setBankOpen(false)}>
          <div className="builder-modal" onClick={(e) => e.stopPropagation()}>
            <header className="builder-modal-header">
              <h3>Question bank</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBankOpen(false)}>
                Close
              </button>
            </header>
            <div className="builder-bank-filters">
              <input
                className="hr-input"
                placeholder="Search questions…"
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
              />
              <select className="hr-select" value={bankTypeFilter} onChange={(e) => setBankTypeFilter(e.target.value)}>
                <option value="">All types</option>
                {QUESTION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="builder-bank-list">
              {filteredBank.length === 0 ? (
                <p className="builder-card-desc">No questions found. Create questions in the Question Bank or add inline.</p>
              ) : (
                filteredBank.map((q) => {
                  const used = usedQuestionIds.has(q.QuestionID);
                  return (
                    <div key={q.QuestionID} className="builder-bank-item">
                      <div>
                        <span className="builder-q-type">{q.QuestionType}</span>
                        <p>{q.Question}</p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={used}
                        onClick={() => void attachFromBank(q.QuestionID)}
                      >
                        {used ? "In test" : "Add"}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {toast && <div className="status-toast">{toast}</div>}
    </div>
  );
}
