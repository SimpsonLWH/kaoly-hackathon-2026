// Words and small rules for the Reach your agent section. Pure, so it's tested without the page.

// A link code as people read it: four characters, a space, four more.
export function codeText(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}

// "Works for 10 more minutes", or that it has run out.
export function codeExpiry(expiresAt: number, now: number): string {
  const left = expiresAt - now;
  if (left <= 0) return "This code has run out. Make a new one.";
  const minutes = Math.ceil(left / 60_000);
  return `Works for ${minutes} more ${minutes === 1 ? "minute" : "minutes"}.`;
}

// The line under the agent's address. Not set up means the server has no mail yet.
export function emailDetail(enabled: boolean): string {
  return enabled
    ? "Send mail to this address, or copy it on a thread. Mail from you starts work. Replies wait for you to send them."
    : "Email isn't available yet.";
}
