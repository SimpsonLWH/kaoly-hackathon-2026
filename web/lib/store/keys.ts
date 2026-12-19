/** Shared key names, so every worker reads and writes the same places. */
export const K = {
  feedPublic: "feed:public",
  feedSession: (sid: string) => `feed:session:${sid}`,
  /** Map of employee id -> partial Employee (status changes, hires, stats). */
  employeeOverrides: "employees:overrides",
  hires: "hires:list",
  approvals: "approvals:list",
  approval: (id: string) => `approval:${id}`,
  approvalsSession: (sid: string) => `approvals:session:${sid}`,
  counter: (name: string) => `counter:${name}`,
  counterSession: (sid: string, name: string) => `counter:session:${sid}:${name}`,
  ledger: "ledger:list",
  once: (key: string) => `once:${key}`,
} as const;
