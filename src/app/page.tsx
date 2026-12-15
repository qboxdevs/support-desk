import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getCurrentAgent } from "@/lib/auth/session";
import { countAgents } from "@/lib/services/agents";

export default async function Home() {
  if ((await countAgents(getDb())) === 0) redirect("/setup");
  redirect((await getCurrentAgent()) ? "/dashboard" : "/login");
}
