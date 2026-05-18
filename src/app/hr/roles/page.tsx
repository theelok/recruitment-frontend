"use client";

import { useEffect } from "react";
import { useState } from "react";
import HrShell from "@/components/HrShell";
import Link from "next/link";

type Role = { RoleID: string; RoleName: string };

export default function HrRolesPage() {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";
  const [roles, setRoles] = useState<Role[]>([]);
  const [message, setMessage] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const loadRoles = async () => {
    const response = await fetch(`${baseUrl}/api/hr/roles`);
    if (response.ok) {
      setRoles(await response.json());
    }
  };

  useEffect(() => {
    void loadRoles();
  }, [baseUrl]);

  const onDelete = async (roleId: string) => {
    const confirmed = window.confirm("Delete this role?");
    if (!confirmed) return;
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${baseUrl}/api/hr/roles/${roleId}`, {
        method: "DELETE",
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(body?.error ?? "Failed to delete role");
        return;
      }
      setMessage("Role deleted");
      await loadRoles();
    } finally {
      setLoading(false);
    }
  };

  return (
    <HrShell title="Role Management" subtitle="Manage job roles used for assessments and candidate invitations.">
      <div className="hr-actions" style={{ marginBottom: 24 }}>
        <Link href="/hr/roles/create" className="btn btn-primary">
          <span>➕</span> Create New Role
        </Link>
      </div>

      <div className="hr-table-container">
        <table className="hr-table">
          <thead>
            <tr>
              <th>Role Name</th>
              <th>ID</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {roles.length === 0 ? (
              <tr>
                <td colSpan={3}>
                  <div className="hr-empty">No roles defined yet. Create your first role to get started.</div>
                </td>
              </tr>
            ) : (
              roles.map((role) => (
                <tr key={role.RoleID}>
                  <td style={{ fontWeight: 600 }}>{role.RoleName}</td>
                  <td style={{ color: "var(--text-muted)", fontSize: 12, fontFamily: "monospace" }}>{role.RoleID}</td>
                  <td>
                    <div className="hr-actions" style={{ justifyContent: "flex-end" }}>
                      <Link href={`/hr/roles/${role.RoleID}/edit`} className="btn btn-secondary btn-sm">
                        Edit
                      </Link>
                      <button 
                        className="btn btn-danger btn-sm" 
                        type="button" 
                        onClick={() => void onDelete(role.RoleID)} 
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
