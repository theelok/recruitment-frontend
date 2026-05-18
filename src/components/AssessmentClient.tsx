"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAntiCheat } from "@/hooks/useAntiCheat";

type Option = { optionId: string; optionLabel: string; optionText: string };
type Question = {
  id: string;
  question: string;
  questionType: string;
  title: string;
  testType: string | null;
  options: Option[];
  isMultiSelect?: boolean;
};

type AssessmentClientProps = {
  inviteToken?: string;
  initialCandidateName?: string;
};

export default function AssessmentClient({
  inviteToken,
  initialCandidateName = "",
}: AssessmentClientProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";
  const [candidateName, setCandidateName] = useState(initialCandidateName);
  const [candidateTitle, setCandidateTitle] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [question, setQuestion] = useState<Question | null>(null);
  const [answer, setAnswer] = useState("");
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [resultPackage, setResultPackage] = useState<unknown>(null);
  const [timerSec, setTimerSec] = useState(20 * 60);
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [copyActionCount, setCopyActionCount] = useState(0);
  const [currentTestType, setCurrentTestType] = useState<string | null>(null);
  const [disqualified, setDisqualified] = useState(false);
  const [startError, setStartError] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const sessionTestIdRef = useRef<string | null>(null);
  const sessionInviteIdRef = useRef<string | null>(null);
  const autoStartAttemptedRef = useRef(false);

  const hasValidInvite = Boolean(inviteToken?.trim());
  const canAutoStart = hasValidInvite && Boolean(initialCandidateName?.trim());
  const isExamActive = Boolean(sessionId) && timerSec > 0;

  useEffect(() => {
    setCandidateName(initialCandidateName);
  }, [initialCandidateName]);

  const { requestFullscreenFromGesture } = useAntiCheat({
    enabled: isExamActive,
    sessionId,
    questionId: question?.id ?? null,
    onDisqualified: () => {
      setDisqualified(true);
      void submitAnswerInternal(false);
    },
    onViolation: (type) => {
      if (type === "BLOCKED_SHORTCUT" || type === "COPY_ACTION" || type === "RIGHT_CLICK") {
        setCopyActionCount((prev) => prev + 1);
        return;
      }
      setTabSwitchCount((prev) => prev + 1);
    },
  });

  const completeExam = useCallback(
    async (reason: string, overrideSessionId?: string) => {
      const targetSessionId = overrideSessionId ?? sessionId;
      if (!targetSessionId) return;
      const response = await fetch(`${baseUrl}/api/exam/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: targetSessionId,
          inviteId: sessionInviteIdRef.current ?? undefined,
        }),
      });

      if (!response.ok) return;

      const payload = await response.json();
      setResultPackage(payload);
      setSessionId(null);
      setQuestion(null);
    },
    [baseUrl, sessionId],
  );

  useEffect(() => {
    if (!isExamActive) return;
    const interval = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          void completeExam("Timer ended");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [completeExam, isExamActive]);

  const loadQuestion = useCallback(
    async (nextIndex: number, examSessionId: string, testIdOverride?: string): Promise<boolean> => {
      const effectiveTestId = (testIdOverride ?? sessionTestIdRef.current ?? "").trim();
      if (!effectiveTestId) {
        setStartError("Assessment configuration is incomplete. Please contact HR.");
        return false;
      }
      const query = new URLSearchParams({ testId: effectiveTestId });
      const response = await fetch(
        `${baseUrl}/api/exam/question/${examSessionId}/${nextIndex}?${query.toString()}`,
      );
      if (response.status === 404) {
        if (nextIndex === 0) {
          setQuestion(null);
          setSessionId(null);
          setStartError("No questions are configured for this assessment. Please contact HR.");
          return false;
        }
        await completeExam("Exam completed", examSessionId);
        return false;
      }
      if (!response.ok) {
        if (response.status === 409) {
          const payload = await response.json().catch(() => null);
          await completeExam(`Session ended (${payload?.status ?? "inactive"})`, examSessionId);
          return false;
        }
        setStartError("Failed to load question. Please try again or contact HR.");
        return false;
      }
      const payload = await response.json();
      const options: Option[] = Array.isArray(payload.options)
        ? payload.options.map((o: unknown, idx: number) => {
            const rec = o as Record<string, unknown>;
            const label =
              String(rec.OptionLabel ?? rec.optionLabel ?? "").trim() ||
              String.fromCharCode(65 + idx);
            return {
              optionId: String(rec.OptionID ?? rec.optionId ?? ""),
              optionLabel: label,
              optionText: String(rec.OptionText ?? rec.optionText ?? ""),
            };
          })
        : [];

      if (payload.totalQuestions) {
        setTotalQuestions(payload.totalQuestions);
      }

      setQuestion({
        id: payload.questionId,
        question: payload.question,
        questionType: payload.questionType,
        title: payload.title,
        testType: payload.testType ?? null,
        options,
        isMultiSelect: Boolean(payload.isMultiSelect),
      });
      setQuestionIndex(nextIndex);
      setSelectedOptionId(null);
      setSelectedOptionIds([]);
      setAnswer("");

      try {
        const answerResponse = await fetch(`${baseUrl}/api/exam/answer/${examSessionId}/${payload.questionId}`);
        if (answerResponse.ok) {
          const answerData = await answerResponse.json();
          if (payload.isMultiSelect) {
            const ids = JSON.parse(answerData.answerText || "[]");
            setSelectedOptionIds(ids);
          } else {
            setAnswer(answerData.answerText || "");
            setSelectedOptionId(answerData.selectedOptionId || null);
          }
        }
      } catch {
        // start fresh
      }

      return true;
    },
    [baseUrl, completeExam],
  );

  const startExam = useCallback(
    async (options?: { requireFullscreen?: boolean }) => {
      setStartError("");
      if (!inviteToken?.trim()) {
        setStartError("Invalid invitation link. Ask HR for a new link.");
        return false;
      }
      const name = (candidateName || initialCandidateName).trim();
      if (!name) {
        setStartError("Please enter your name before starting.");
        return false;
      }

      if (options?.requireFullscreen !== false) {
        const fullscreenEntered = await requestFullscreenFromGesture();
        if (!fullscreenEntered) {
          setStartError("Please allow fullscreen to continue.");
          return false;
        }
      }

      const response = await fetch(`${baseUrl}/api/exam/session/from-invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: inviteToken.trim(), name }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const detail = typeof body?.detail === "string" ? body.detail : null;
        setStartError(
          body?.error ??
            detail ??
            (response.status === 404
              ? "Invalid invitation link. Please ask HR for a new link."
              : "Failed to start assessment. Please try again or contact HR."),
        );
        return false;
      }

      const body = await response.json();
      setSessionId(body.sessionId);
      const resolvedTitle = body.title ?? "";
      setCandidateTitle(resolvedTitle);
      const resolvedTestId = String(body.testId ?? "");
      sessionTestIdRef.current = resolvedTestId;
      sessionInviteIdRef.current = body.inviteId ? String(body.inviteId) : null;
      const nextTestType = (body.testType as string | undefined) ?? null;
      setCurrentTestType(nextTestType);

      if (body.totalQuestions) {
        setTotalQuestions(body.totalQuestions);
      }

      if (body.expiresAt) {
        const remaining = Math.floor((new Date(body.expiresAt).getTime() - Date.now()) / 1000);
        setTimerSec(Math.max(60, remaining));
      } else {
        setTimerSec(20 * 60);
      }

      const loaded = await loadQuestion(0, body.sessionId, resolvedTestId);
      if (!loaded) return false;

      setAnswer("");
      setSelectedOptionId(null);
      setSelectedOptionIds([]);
      setResultPackage(null);
      return true;
    },
    [
      baseUrl,
      candidateName,
      initialCandidateName,
      inviteToken,
      loadQuestion,
      requestFullscreenFromGesture,
    ],
  );

  // HR link includes token + name — start session immediately when page opens.
  useEffect(() => {
    if (!canAutoStart || autoStartAttemptedRef.current || sessionId) return;
    autoStartAttemptedRef.current = true;
    setIsStarting(true);
    void startExam({ requireFullscreen: false }).finally(() => setIsStarting(false));
  }, [canAutoStart, sessionId, startExam]);

  // First click on the exam enters fullscreen (browser requires a user gesture).
  useEffect(() => {
    if (!sessionId || !question) return;
    const onFirstClick = () => {
      void requestFullscreenFromGesture();
    };
    document.addEventListener("click", onFirstClick, { once: true });
    return () => document.removeEventListener("click", onFirstClick);
  }, [sessionId, question, requestFullscreenFromGesture]);

  const submitAnswerInternal = async (loadNext = true) => {
    if (!sessionId || !question) return;

    const response = await fetch(`${baseUrl}/api/exam/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        questionId: question.id,
        answerText: answer,
        selectedOptionId,
        selectedOptionIds,
        tabSwitchCount,
        copyActionCount,
      }),
    });

    if (!response.ok) {
      if (response.status === 409) {
        const payload = await response.json().catch(() => null);
        await completeExam(
          `Session ended (${payload?.status ?? payload?.error ?? "inactive"})`,
          sessionId,
        );
      }
      return;
    }

    if (loadNext && !disqualified) {
      await loadQuestion(questionIndex + 1, sessionId);
    }
  };

  const submitAnswer = async () => {
    if (!sessionId || !question) return;

    const isMulti = Boolean(question.isMultiSelect);
    const isMcq = question.questionType?.toLowerCase().includes("mcq");

    if (isMulti && selectedOptionIds.length === 0) {
      setStartError("Please select at least one option.");
      return;
    }
    if (!isMulti && isMcq && !selectedOptionId) {
      setStartError("Please select an option.");
      return;
    }

    setStartError("");
    await submitAnswerInternal();
  };

  if (!hasValidInvite) {
    return (
      <main>
        <div className="assessment-container">
          <h1 style={{ textAlign: "center", marginBottom: 16 }}>Assessment invitation required</h1>
          <p style={{ textAlign: "center", color: "var(--text-muted)" }}>
            Open the link HR sent you. It should look like: <code>/?token=...&amp;name=...</code>
          </p>
        </div>
      </main>
    );
  }

  return (
    <main>
      {resultPackage ? (
        <div className="assessment-container">
          <div className="assessment-complete-header">
            <h2 className="assessment-complete-title">Assessment complete</h2>
            <p className="assessment-complete-subtitle">
              Thank you. Your responses have been submitted successfully.
            </p>
          </div>
        </div>
      ) : disqualified ? (
        <div className="assessment-container">
          <div className="assessment-complete-header">
            <h2 className="assessment-complete-title">Assessment disqualified</h2>
            <p className="assessment-complete-subtitle">
              This session ended due to policy violations.
            </p>
          </div>
        </div>
      ) : !sessionId ? (
        <div className="assessment-container">
          {isStarting ? (
            <>
              <h1 style={{ textAlign: "center", marginBottom: 8 }}>Starting your assessment</h1>
              <p style={{ textAlign: "center", color: "var(--text-muted)" }}>
                Please wait while we prepare your questions…
              </p>
            </>
          ) : canAutoStart ? null : (
            <>
              <h1 style={{ textAlign: "center", marginBottom: 8 }}>Almost there</h1>
              <p style={{ textAlign: "center", color: "var(--text-muted)", marginBottom: 24 }}>
                Enter your name to continue.
              </p>
              <label htmlFor="candidateName" className="hr-label" style={{ display: "block", marginBottom: 20 }}>
                Your name
                <input
                  id="candidateName"
                  className="hr-input"
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  placeholder="Full name"
                />
              </label>
              <div className="row" style={{ justifyContent: "center" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setIsStarting(true);
                    void startExam().finally(() => setIsStarting(false));
                  }}
                  disabled={!candidateName.trim()}
                  style={{ padding: "14px 32px", fontSize: 16 }}
                >
                  Continue
                </button>
              </div>
            </>
          )}

          {startError ? (
            <p style={{ color: "var(--danger)", fontSize: 14, marginTop: 16, textAlign: "center" }} role="alert">
              {startError}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="assessment-container">
          {question ? (
            <div className="question-section">
              <div className="progress-container" style={{ marginBottom: 24 }}>
                <div
                  className="progress-info"
                  style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}
                >
                  <span style={{ fontSize: 14, color: "var(--text-muted)", fontWeight: 500 }}>
                    Question {questionIndex + 1} of {totalQuestions}
                  </span>
                  <span style={{ fontSize: 14, color: "var(--text-muted)" }}>
                    {Math.round(((questionIndex + 1) / totalQuestions) * 100)}%
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${((questionIndex + 1) / totalQuestions) * 100}%` }}
                  />
                </div>
              </div>

              <h2 className="question-title">{question.question}</h2>

              <div className="options-section">
                {question.isMultiSelect ? (
                  question.options.map((opt) => {
                    const checked = selectedOptionIds.includes(opt.optionId);
                    return (
                      <label key={opt.optionId} className={`option-label ${checked ? "selected" : ""}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedOptionIds((prev) =>
                              checked ? prev.filter((id) => id !== opt.optionId) : [...prev, opt.optionId],
                            );
                          }}
                        />
                        <span className="option-text">{opt.optionText}</span>
                      </label>
                    );
                  })
                ) : question.questionType?.toLowerCase().includes("mcq") ? (
                  question.options.map((opt) => (
                    <label
                      key={opt.optionId}
                      className={`option-label ${selectedOptionId === opt.optionId ? "selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="mcq"
                        checked={selectedOptionId === opt.optionId}
                        onChange={() => setSelectedOptionId(opt.optionId)}
                      />
                      <span className="option-text">{opt.optionText}</span>
                    </label>
                  ))
                ) : (
                  <textarea
                    rows={6}
                    className="hr-textarea"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Write your answer..."
                  />
                )}
              </div>

              {startError ? (
                <p style={{ color: "var(--danger)", fontSize: 14, marginTop: 16 }} role="alert">
                  {startError}
                </p>
              ) : null}

              <div className="row" style={{ justifyContent: "space-between", marginTop: 32 }}>
                <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
                  Time left: {Math.floor(timerSec / 60)}m {timerSec % 60}s
                </span>
                <div>
                  {questionIndex > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ marginRight: 12 }}
                      onClick={() => void loadQuestion(questionIndex - 1, sessionId)}
                    >
                      Previous
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ marginRight: 12 }}
                    onClick={() => void completeExam("Manual submission")}
                  >
                    Submit
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => void submitAnswer()}>
                    {questionIndex === totalQuestions - 1 ? "Finish" : "Next"}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
