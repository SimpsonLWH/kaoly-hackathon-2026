// Outbound block list: every address and domain that appears in data/. Hashed, so the repo holds no raw addresses.
import data from "./data-blocklist.json";

const addressSet = new Set<string>((data as { addresses: string[] }).addresses);
const domainSet = new Set<string>((data as { domains: string[] }).domains);

async function sha16(s: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

/** True when the address or any parent domain of it appears in data/. */
export async function isDataAddress(address: string): Promise<boolean> {
  const a = address.trim().toLowerCase();
  if (addressSet.has(await sha16(a))) return true;
  const labels = (a.split("@")[1] ?? "").split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    if (domainSet.has(await sha16(labels.slice(i).join(".")))) return true;
  }
  return false;
}
