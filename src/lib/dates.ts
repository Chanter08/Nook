const pad = (value: number) => String(value).padStart(2, "0");
const asDate = (value: string) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + "T12:00:00" : value);

/** "24 Dec", with the year only when it isn't this year. Takes a date key or a timestamp. */
export function formatDay(value: string, now = new Date()) {
  const date = asDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

/** "24 Dec, 19:05" in the device's time zone. */
export function formatDayTime(value: string, now = new Date()) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : `${formatDay(value, now)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
