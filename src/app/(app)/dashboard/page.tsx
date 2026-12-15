import type { Metadata } from "next";
import Link from "next/link";
import { requireAgent } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listAgents } from "@/lib/services/agents";
import { listGroups } from "@/lib/services/groups";
import { can } from "@/lib/permissions";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const agent = await requireAgent();
  const params = await searchParams;
  const db = getDb();
  const [agents, groups] = await Promise.all([listAgents(db), listGroups(db)]);
  const isAdmin = can(agent.permissions, "admin.agents");
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hello, {agent.name.split(" ")[0]}</h1>
          <p>Your tickets will appear here once ticketing is switched on.</p>
        </div>
      </div>
      {params.welcome && (
        <p className="notice notice-ok">
          Setup is complete. Next, add your team under <Link href="/admin/agents">Agents</Link> and check{" "}
          <Link href="/admin/branding">Branding</Link>.
        </p>
      )}
      {params.denied && <p className="notice notice-error">You don&apos;t have access to that page.</p>}
      <div className="grid-cards" style={{ marginTop: "1rem" }}>
        <div className="card">
          <div className="muted">Active agents</div>
          <div className="stat">{agents.filter((a) => a.active).length}</div>
          {isAdmin && <Link href="/admin/agents">Manage agents</Link>}
        </div>
        <div className="card">
          <div className="muted">Groups</div>
          <div className="stat">{groups.length}</div>
          {can(agent.permissions, "admin.groups") && <Link href="/admin/groups">Manage groups</Link>}
        </div>
        <div className="card">
          <div className="muted">Your role</div>
          <div className="stat" style={{ fontSize: "1.2rem", marginTop: "0.6rem" }}>{agent.roleName}</div>
        </div>
      </div>
    </>
  );
}
