import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { NavLink } from "@/components/NavLink";
import { requireAgent } from "@/lib/auth/session";
import { loadBranding } from "@/lib/branding-server";
import { can } from "@/lib/permissions";
import { signOut } from "../login/actions";

const ADMIN_LINKS = [
  { href: "/admin/agents", label: "Agents", permission: "admin.agents" },
  { href: "/admin/groups", label: "Groups", permission: "admin.groups" },
  { href: "/admin/roles", label: "Roles", permission: "admin.roles" },
  { href: "/admin/branding", label: "Branding", permission: "admin.branding" },
  { href: "/admin/integrations", label: "Integrations", permission: "admin.integrations" },
  { href: "/admin/audit-log", label: "Audit log", permission: "admin.audit_log" },
] as const;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const agent = await requireAgent();
  const branding = await loadBranding();
  const adminLinks = ADMIN_LINKS.filter((l) => can(agent.permissions, l.permission));
  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/dashboard">
          <BrandMark branding={branding} />
        </Link>
        <nav className="nav" aria-label="Main">
          <NavLink href="/dashboard">Dashboard</NavLink>
          <NavLink href="/profile">My profile</NavLink>
          {adminLinks.length > 0 && <span className="nav-label">Admin</span>}
          {adminLinks.map((l) => (
            <NavLink key={l.href} href={l.href}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="who">{agent.name}</div>
          <div className="role">{agent.roleName}</div>
          <form action={signOut}>
            <button type="submit" className="link-button">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
