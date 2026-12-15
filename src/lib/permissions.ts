/**
 * Permission keys. Roles hold a list of these; checks go through `can()`.
 * Ticket, report and knowledge base permissions are defined now so later
 * build steps plug into the same role model.
 */
export const PERMISSIONS = {
  "tickets.reply": "Reply to customers and add notes",
  "tickets.edit": "Edit ticket properties (status, priority, assignee, fields)",
  "tickets.merge": "Merge, split and link tickets",
  "tickets.delete": "Delete or mark tickets as spam",
  "tickets.bulk": "Use bulk actions on the ticket list",
  "tickets.export": "Export tickets to CSV",
  "tickets.note_only": "Add private notes only (collaborator access)",
  "contacts.manage": "Create and edit contacts and companies",
  "kb.manage": "Write and publish knowledge base articles",
  "reports.view": "View reports and dashboards",
  "admin.agents": "Add, edit and deactivate agents",
  "admin.groups": "Manage groups and their members",
  "admin.roles": "Manage roles and permissions",
  "admin.branding": "Change branding and helpdesk settings",
  "admin.workflows": "Manage ticket fields, SLAs, automations and canned responses",
  "admin.integrations": "Manage integrations, API keys and webhooks",
  "admin.audit_log": "View the audit log",
  "account.owner": "Manage account administrators and account-wide settings",
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const PERMISSION_GROUPS: { label: string; keys: Permission[] }[] = [
  {
    label: "Tickets",
    keys: [
      "tickets.reply",
      "tickets.edit",
      "tickets.merge",
      "tickets.delete",
      "tickets.bulk",
      "tickets.export",
      "tickets.note_only",
    ],
  },
  { label: "Customers and knowledge", keys: ["contacts.manage", "kb.manage"] },
  { label: "Reports", keys: ["reports.view"] },
  {
    label: "Administration",
    keys: [
      "admin.agents",
      "admin.groups",
      "admin.roles",
      "admin.branding",
      "admin.workflows",
      "admin.integrations",
      "admin.audit_log",
      "account.owner",
    ],
  },
];

const AGENT_PERMISSIONS: Permission[] = [
  "tickets.reply",
  "tickets.edit",
  "tickets.merge",
  "tickets.bulk",
  "contacts.manage",
  "kb.manage",
];

export const OWNER_ROLE = "Account owner";

/** Roles created on first start. Names are Abeo's own. */
export const SYSTEM_ROLES: { name: string; description: string; permissions: Permission[] }[] = [
  {
    name: OWNER_ROLE,
    description: "Full access, including managing other administrators.",
    permissions: ALL_PERMISSIONS,
  },
  {
    name: "Administrator",
    description: "Full access to the helpdesk and its settings.",
    permissions: ALL_PERMISSIONS.filter((p) => p !== "account.owner"),
  },
  {
    name: "Team lead",
    description: "Works tickets, runs reports and manages groups.",
    permissions: [
      ...AGENT_PERMISSIONS,
      "tickets.delete",
      "tickets.export",
      "reports.view",
      "admin.groups",
    ],
  },
  {
    name: "Agent",
    description: "Works tickets, contacts and knowledge base articles.",
    permissions: AGENT_PERMISSIONS,
  },
  {
    name: "Collaborator",
    description: "Can view tickets shared with them and add private notes.",
    permissions: ["tickets.note_only"],
  },
  {
    name: "Report viewer",
    description: "Can view reports only.",
    permissions: ["reports.view"],
  },
];

export function isPermission(value: string): value is Permission {
  return Object.prototype.hasOwnProperty.call(PERMISSIONS, value);
}

export function can(permissions: readonly string[], permission: Permission): boolean {
  return permissions.includes(permission);
}

export function hasAnyAdmin(permissions: readonly string[]): boolean {
  return permissions.some((p) => p.startsWith("admin."));
}

/** Keeps only known permission keys, in canonical order. */
export function normalisePermissions(values: readonly string[]): Permission[] {
  const set = new Set(values);
  return ALL_PERMISSIONS.filter((p) => set.has(p));
}
