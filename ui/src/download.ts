// Saving a file the server made (an export) and printing one (a deck or doc as PDF, through the
// browser's print dialog). Both work from a blob, so the sign-in header is sent by the fetch.

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** Opens an HTML export in a new window and opens the print dialog (Save as PDF). */
export function printHtml(blob: Blob): void {
  const url = URL.createObjectURL(new Blob([blob], { type: "text/html" }));
  const w = window.open(url, "_blank");
  if (!w) return;
  w.addEventListener("load", () => {
    w.focus();
    w.print();
  });
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
