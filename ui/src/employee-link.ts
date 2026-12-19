import type { FaceKey } from "./agent-mood";
import { go } from "./router";

// Each AI employee's page lives at /team/employee/<id>. Faces and names anywhere in the app open it.

export const EMPLOYEE_ID: Record<FaceKey, string> = {
  tom: "emp_tom_01",
  billing: "emp_billing_01",
  dispatch: "emp_dispatch_01",
  parts: "emp_parts_01",
};

export const EMPLOYEE_IDS: readonly string[] = Object.values(EMPLOYEE_ID);

/** Opens the employee's page. */
export function openEmployee(face: FaceKey): void {
  go({ name: "team-employee", id: EMPLOYEE_ID[face] });
}
