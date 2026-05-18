"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import HrShell from "@/components/HrShell";

type RoleRef = { RoleID: string };
type Test = {
  TestID: string;
  Title: string;
  TestType: string;
  DurationMinutes: number;
  RoleTest?: RoleRef[];
};
type Role = { RoleID: string; RoleName: string };

export default function HrInvitesPage() {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";
  const [tests, setTests] = useState<Test[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [selectedTestId, setSelectedTestId] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [expireInMinutes, setExpireInMinutes] = useState(60);
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [message, setMessage] = useState("");
  const [launchUrl, setLaunchUrl] = useState("");

  const selectedTest = useMemo(
    () => tests.find((x) => x.TestID === selectedTestId) ?? null,
    [tests, selectedTestId],
  );

  const candidateRoles = useMemo(() => {
    if (!selectedTest?.RoleTest) return [];
    const roleIds = new Set(selectedTest.RoleTest.map((x) => x.RoleID));
    return roles.filter((role) => roleIds.has(role.RoleID));
  }, [selectedTest, roles]);

  useEffect(() => {
    const load = async () => {
      const [testsResp, rolesResp] = await Promise.all([
        fetch(`${baseUrl}/api/hr/tests`),
        fetch(`${baseUrl}/api/hr/roles`),
      ]);
      if (testsResp.ok) setTests(await testsResp.json());
      if (rolesResp.ok) setRoles(await rolesResp.json());
    };
    void load();
  }, []);

  useEffect(() => {
    if (selectedTest) {
      setDurationMinutes(selectedTest.DurationMinutes || 20);
      if (candidateRoles.length === 1) setSelectedRoleId(candidateRoles[0].RoleID);
      if (candidateRoles.length !== 1) setSelectedRoleId("");
    }
  }, [selectedTestId, selectedTest, candidateRoles.length]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage("");
    setLaunchUrl("");
    const response = await fetch(`${baseUrl}/api/hr/invites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        testId: selectedTestId,
        candidateName,
        roleId: selectedRoleId || null,
        durationMinutes,
        expireInMinutes,
        maxAttempts,
      }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setMessage(body?.error ?? "Failed to generate invite");
      return;
    }
    setLaunchUrl(body.launchUrl ?? "");
    setMessage("Invite generated");
  };

  return (
    <HrShell title="Candidate Invites" subtitle="Generate secure and time-limited links for candidates.">
      <div className="hr-grid" style={{ maxWidth: 800 }}>
        <form onSubmit={onSubmit} className="hr-card" style={{ display: "grid", gap: 20 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <label className="hr-label">
              Assessment Test
              <select className="hr-select" value={selectedTestId} onChange={(e) => setSelectedTestId(e.target.value)} required>
                <option value="">Select test...</option>
                {tests.map((test) => (
                  <option key={test.TestID} value={test.TestID}>
                    {test.Title} ({test.TestType})
                  </option>
                ))}
              </select>
            </label>

            <label className="hr-label">
              Candidate Full Name
              <input 
                className="hr-input" 
                value={candidateName} 
                onChange={(e) => setCandidateName(e.target.value)} 
                placeholder="e.g. John Doe"
                required 
              />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            {candidateRoles.length > 0 && (
              <label className="hr-label">
                Job Role
                <select className="hr-select" value={selectedRoleId} onChange={(e) => setSelectedRoleId(e.target.value)} required>
                  <option value="">Select role...</option>
                  {candidateRoles.map((role) => (
                    <option key={role.RoleID} value={role.RoleID}>
                      {role.RoleName}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="hr-label">
              Duration (minutes)
              <input className="hr-input" type="number" min={1} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <label className="hr-label">
              Expires In (minutes)
              <input className="hr-input" type="number" min={1} value={expireInMinutes} onChange={(e) => setExpireInMinutes(Number(e.target.value))} />
            </label>

            <label className="hr-label">
              Max Attempts
              <input className="hr-input" type="number" min={1} value={maxAttempts} onChange={(e) => setMaxAttempts(Number(e.target.value))} />
            </label>
          </div>

          <div className="hr-actions" style={{ marginTop: 12 }}>
            <button className="btn btn-primary" type="submit">
              <span>🚀</span> Generate Invite Link
            </button>
          </div>
        </form>

        {message && <div className="hr-alert"><span>ℹ️</span> {message}</div>}

        {launchUrl && (
          <div className="hr-card" style={{ marginTop: 12, border: "2px solid var(--primary-light)", background: "var(--primary-light)" }}>
            <h3 style={{ margin: "0 0 12px 0", fontSize: 16, color: "var(--primary)" }}>Invite Link Ready</h3>
            <div style={{ display: "flex", gap: 12 }}>
              <input 
                className="hr-input" 
                readOnly 
                value={launchUrl} 
                style={{ background: "white", border: "1px solid var(--primary)" }}
              />
              <button 
                className="btn btn-primary" 
                onClick={() => {
                  void navigator.clipboard.writeText(launchUrl);
                  alert("Copied to clipboard!");
                }}
              >
                Copy
              </button>
            </div>
            <p style={{ margin: "12px 0 0 0", fontSize: 13, color: "var(--text-muted)" }}>
              Share this link with the candidate. It will expire in {expireInMinutes} minutes.
            </p>
          </div>
        )}
      </div>
    </HrShell>
  );
}
