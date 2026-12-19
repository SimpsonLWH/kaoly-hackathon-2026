"use client";
// Hire the Parts coordinator. The server writes the hire once; repeats change nothing.
import { useState } from "react";

export function HireButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const hire = async () => {
    const r = await fetch("/api/hire", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ employee_id: "emp_parts_01" }) });
    const d = await r.json();
    setMsg(d.created ? `Hired. Story: ${d.hire?.story ?? ""}` : d.error ? `Error: ${d.error}` : "Already hired.");
  };
  return <p><button onClick={hire}>Hire Parts coordinator</button> {msg}</p>;
}
