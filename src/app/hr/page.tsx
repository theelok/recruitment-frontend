import Link from "next/link";
import HrShell from "@/components/HrShell";

const pages = [
  { href: "/hr/tests", label: "Tests", desc: "Create and edit assessments in one unified builder — roles, sections, questions, and invites.", icon: "📝" },
  { href: "/hr/questions", label: "Question Bank", desc: "Build and reuse a library of MCQ, open-ended, and coding questions.", icon: "❓" },
];

export default function HrHomePage() {
  return (
    <HrShell title="HR Admin Dashboard" subtitle="Welcome back! Manage your hiring assessments and candidate flow from here.">
      <div className="hr-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 24 }}>
          {pages.map((page) => (
            <Link
              key={page.href}
              href={page.href}
              className="hr-card"
              style={{ textDecoration: "none", display: "grid", gap: 12, padding: 24 }}
            >
              <div style={{ fontSize: 32 }}>{page.icon}</div>
              <div>
                <h3 style={{ margin: "0 0 4px 0", color: "var(--text-main)", fontSize: 18 }}>{page.label}</h3>
                <p style={{ color: "var(--text-muted)", fontSize: 14, margin: 0, lineHeight: 1.5 }}>{page.desc}</p>
              </div>
              <div style={{ marginTop: 8, color: "var(--primary)", fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", gap: 4 }}>
                Open Module <span>→</span>
              </div>
            </Link>
          ))}
      </div>
    </HrShell>
  );
}
