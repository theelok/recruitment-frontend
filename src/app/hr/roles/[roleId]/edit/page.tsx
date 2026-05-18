"use client";

import HrShell from "@/components/HrShell";
import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type Role = { RoleID: string; RoleName: string };

export default function EditRolePage() {
  const router = useRouter();
  const params = useParams<{ roleId: string }>();
  const roleId = params.roleId;
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";
  const [roleName, setRoleName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      const response = await fetch(`${baseUrl}/api/hr/roles`);
      if (!response.ok) return;
      const rows = (await response.json()) as Role[];
      const role = rows.find((x) => x.RoleID === roleId);
      if (role) setRoleName(role.RoleName);
    };
    void load();
  }, [baseUrl, roleId]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${baseUrl}/api/hr/roles/${roleId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleName }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(body?.error ?? "Failed to update role");
        return;
      }
      router.push("/hr/roles");
    } finally {
      setLoading(false);
    }
  };

  return (
    <HrShell title="Edit Role" subtitle="Update selected role name.">
      <form onSubmit={onSubmit} className="hr-grid" style={{ maxWidth: 560 }}>
        <label className="hr-label">
          Role Name
          <input className="hr-input" value={roleName} onChange={(e) => setRoleName(e.target.value)} required />
        </label>
        <button className="primary" disabled={loading}>{loading ? "Saving..." : "Update Role"}</button>
      </form>
      {message && <div className="hr-alert">{message}</div>}
    </HrShell>
  );
}
