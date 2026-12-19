/** Shared key names, so every worker reads and writes the same places. */
export const K = {
  feedPublic: "feed:public",
  feedSession: (sid: string) => `feed:session:${sid}`,
  employee: (id: string) => `employee:${id}`,
  employeeIds: "employees:ids",
  approvals: "approvals:list",
  approval: (id: string) => `approval:${id}`,
  approvalsSession: (sid: string) => `approvals:session:${sid}`,
  counter: (name: string) => `counter:${name}`,
  once: (key: string) => `once:${key}`,
  seeded: "seed:v1",
} as const;
