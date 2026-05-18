"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode } from "react";

type HrShellProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  wide?: boolean;
  /** Full-width canvas without header/panel wrapper (e.g. test builder) */
  builder?: boolean;
};

const navItems = [
  { href: "/hr", label: "Dashboard", icon: "📊" },
  { href: "/hr/questions", label: "Questions", icon: "❓" },
  { href: "/hr/tests", label: "Tests", icon: "📝" },
];

function isNavActive(pathname: string, href: string) {
  if (pathname === href) return true;
  if (href === "/hr/tests") {
    return pathname.startsWith("/hr/tests");
  }
  return href !== "/hr" && pathname.startsWith(href);
}

export default function HrShell({ title, subtitle, children, wide, builder }: HrShellProps) {
  const pathname = usePathname();

  const sidebar = (
    <aside className="hr-sidebar">
      <div style={{ padding: "0 12px 20px", borderBottom: "1px solid var(--border)", marginBottom: 12 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "var(--primary)" }}>HR Admin</h2>
      </div>
      <nav className="hr-sidebar-nav">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`hr-nav-link ${isNavActive(pathname, item.href) ? "active" : ""}`}
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );

  if (builder) {
    return (
      <main className="hr-main hr-main-wide">
        <section className="hr-layout hr-layout-builder">
          {sidebar}
          <div className="hr-builder-slot">{children}</div>
        </section>
      </main>
    );
  }

  return (
    <main className={`hr-main${wide ? " hr-main-wide" : ""}`}>
      <section className="hr-layout">
        {sidebar}
        <div className="hr-shell">
          <header className="hr-header">
            <div>
              <h1 className="hr-title">{title}</h1>
              {subtitle ? <p className="hr-subtitle">{subtitle}</p> : null}
            </div>
          </header>
          <div className="hr-panel">{children}</div>
        </div>
      </section>
    </main>
  );
}
