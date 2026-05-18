"use client";

import HrShell from "@/components/HrShell";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function CreateRolePage() {
  const router = useRouter();
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";
  const [roleName, setRoleName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${baseUrl}/api/hr/roles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleName }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(body?.error ?? "Failed to create role");
        return;
      }
      router.push("/hr/roles");
    } finally {
      setLoading(false);
    }
  };

  return (
    <HrShell title="Create Role" subtitle="Define a new job role to be used in assessments.">
      <div className="hr-grid" style={{ maxWidth: 600 }}>
        <form onSubmit={onSubmit} className="hr-card" style={{ display: "grid", gap: 20 }}>
          <label className="hr-label">
            Role Name
            <input 
              className="hr-input" 
              value={roleName} 
              onChange={(e) => setRoleName(e.target.value)} 
              placeholder="e.g. Senior Software Engineer"
              required 
            />
          </label>
          <div className="hr-actions" style={{ marginTop: 12 }}>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Saving..." : "Create Role"}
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
