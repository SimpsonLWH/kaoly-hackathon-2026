import { type FaceKey, faceKeyOf } from "./agent-mood";
import { go } from "./router";

// Each AI employee's page lives at /team/employee/<id>. Faces and names anywhere in the app open it.

export const EMPLOYEE_ID: Partial<Record<FaceKey, string>> = {
  tom: "emp_tom_01",
  billing: "emp_billing_01",
  dispatch: "emp_dispatch_01",
  parts: "emp_parts_01",
};

/** The face of an employee (id or name) who has a page; null for a person or a role not hired. */
export function pageFace(idOrName: string | null | undefined): FaceKey | null {
  const face = faceKeyOf(idOrName);
  return face && EMPLOYEE_ID[face] ? face : null;
}

/** Opens the employee's page; a role hired later without its own page opens the org chart. */
export function openEmployee(face: FaceKey): void {
  const id = EMPLOYEE_ID[face];
  go(id ? { name: "team-employee", id } : { name: "team", tab: "org" });
}
