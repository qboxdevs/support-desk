export function formatDateTime(value: Date | string, timeZone = "Europe/London"): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));
}
