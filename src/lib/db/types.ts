import type { ColumnType, Generated, Insertable, Selectable, Updateable } from "kysely";

type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>;

export type TicketScope = "all" | "groups" | "own";

export interface RolesTable {
  id: Generated<number>;
  name: string;
  description: string;
  /** System roles ship with the app and cannot be renamed or deleted. */
  is_system: Generated<boolean>;
  permissions: string[];
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface AgentsTable {
  id: Generated<number>;
  email: string;
  name: string;
  password_hash: string | null;
  role_id: number;
  ticket_scope: Generated<TicketScope>;
  job_title: Generated<string>;
  signature: Generated<string>;
  time_zone: Generated<string>;
  active: Generated<boolean>;
  last_login_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface GroupsTable {
  id: Generated<number>;
  name: string;
  description: Generated<string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface GroupMembersTable {
  group_id: number;
  agent_id: number;
}

export interface SessionsTable {
  /** SHA-256 of the cookie token; the raw token is never stored. */
  id: string;
  agent_id: number;
  expires_at: Timestamp;
  created_at: Timestamp;
  user_agent: string | null;
  ip: string | null;
}

export interface SettingsTable {
  key: string;
  value: ColumnType<unknown, string, string>;
  updated_at: Timestamp;
}

export interface AssetsTable {
  key: string;
  mime_type: string;
  data: Buffer;
  updated_at: Timestamp;
}

export interface AuditLogTable {
  id: Generated<string>;
  actor_id: number | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: ColumnType<Record<string, unknown>, string | undefined, string>;
  ip: string | null;
  created_at: Timestamp;
}

export interface IntegrationsTable {
  id: Generated<number>;
  provider: string;
  name: string;
  enabled: Generated<boolean>;
  config: ColumnType<Record<string, unknown>, string | undefined, string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Database {
  roles: RolesTable;
  agents: AgentsTable;
  groups: GroupsTable;
  group_members: GroupMembersTable;
  sessions: SessionsTable;
  settings: SettingsTable;
  assets: AssetsTable;
  audit_log: AuditLogTable;
  integrations: IntegrationsTable;
}

export type Role = Selectable<RolesTable>;
export type Agent = Selectable<AgentsTable>;
export type NewAgent = Insertable<AgentsTable>;
export type AgentUpdate = Updateable<AgentsTable>;
export type Group = Selectable<GroupsTable>;
