"use client";
// Starts (or reopens) this visitor's bakery case, then opens it. Plain page; reskin later.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { askTom } from "@/lib/tom/useCase";

export default function NewCasePage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    askTom().then((id) => router.replace(`/case/${id}`)).catch((e: Error) => setError(e.message));
  }, [router]);
  return <main><p>{error ? `Could not start the case: ${error}` : "Asking Tom..."}</p></main>;
}
