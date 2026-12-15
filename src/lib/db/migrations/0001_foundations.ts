import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE roles (
      id serial PRIMARY KEY,
      name text NOT NULL,
      description text NOT NULL DEFAULT '',
      is_system boolean NOT NULL DEFAULT false,
      permissions text[] NOT NULL DEFAULT '{}',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX roles_name_key ON roles (lower(name));

    CREATE TABLE agents (
      id serial PRIMARY KEY,
      email text NOT NULL,
      name text NOT NULL,
      password_hash text,
      role_id integer NOT NULL REFERENCES roles(id),
      ticket_scope text NOT NULL DEFAULT 'all' CHECK (ticket_scope IN ('all', 'groups', 'own')),
      job_title text NOT NULL DEFAULT '',
      signature text NOT NULL DEFAULT '',
      time_zone text NOT NULL DEFAULT 'Europe/London',
      active boolean NOT NULL DEFAULT true,
      last_login_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX agents_email_key ON agents (lower(email));

    CREATE TABLE groups (
      id serial PRIMARY KEY,
      name text NOT NULL,
      description text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX groups_name_key ON groups (lower(name));

    CREATE TABLE group_members (
      group_id integer NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      agent_id integer NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
      PRIMARY KEY (group_id, agent_id)
    );
    CREATE INDEX group_members_agent_idx ON group_members (agent_id);

    CREATE TABLE sessions (
      id text PRIMARY KEY,
      agent_id integer NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      user_agent text,
      ip text
    );
    CREATE INDEX sessions_agent_idx ON sessions (agent_id);
    CREATE INDEX sessions_expires_idx ON sessions (expires_at);

    CREATE TABLE settings (
      key text PRIMARY KEY,
      value jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE assets (
      key text PRIMARY KEY,
      mime_type text NOT NULL,
      data bytea NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE audit_log (
      id bigserial PRIMARY KEY,
      actor_id integer REFERENCES agents(id) ON DELETE SET NULL,
      action text NOT NULL,
      target_type text,
      target_id text,
      details jsonb NOT NULL DEFAULT '{}',
      ip text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX audit_log_created_idx ON audit_log (created_at DESC);

    CREATE TABLE integrations (
      id serial PRIMARY KEY,
      provider text NOT NULL,
      name text NOT NULL,
      enabled boolean NOT NULL DEFAULT true,
      config jsonb NOT NULL DEFAULT '{}',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    DROP TABLE integrations, audit_log, assets, settings, sessions, group_members, groups, agents, roles;
  `.execute(db);
}
