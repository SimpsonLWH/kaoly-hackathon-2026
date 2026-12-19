// Plain words for the team's apps. The page shows names and status only; no token ever reaches it.

export interface TeamApp {
  slug: string;
  name: string;
  healthy: boolean;
}

export function appStatusText(app: { healthy: boolean }): string {
  return app.healthy ? "Connected" : "Needs signing in again";
}

// The admin's confirm, naming the person and the app. Used for someone else's account.
export function disconnectMemberCopy(person: string, appName: string): { title: string; body: string } {
  return {
    title: `Disconnect ${appName} for ${person}?`,
    body: `${person}'s routines and chats lose ${appName} until ${person} connects it again.`,
  };
}
