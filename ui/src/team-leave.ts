// The words on "Leave the team?". The last person out of a team closes it (convex/teams.ts, leave), so that person is told so
// instead of being promised the team goes on without them.
export function leaveConfirm(onlyOne: boolean): { title: string; body: string; confirmLabel: string; danger: true } {
  return onlyOne
    ? {
        title: "Leave and delete the team?",
        body: "You're the only one on it, so leaving deletes the team and what it shares. Your own threads and story stay yours.",
        confirmLabel: "Delete the team",
        danger: true,
      }
    : {
        title: "Leave the team?",
        body: "You'll stop seeing what the team knows. Your own threads and story stay yours.",
        confirmLabel: "Leave",
        danger: true,
      };
}
