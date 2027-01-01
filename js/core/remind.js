// Нагадування про заняття: щоденна подія в календарі. Сайт без сервера не може сам надсилати сповіщень.
const two = (n) => String(n).padStart(2, "0"), T = "Піаніно: заняття в «Ладі»", URLS = "https://tey-33.github.io/lad/";
/** Найближчий такий час: {from, to} у вигляді 20270101T190000, без часового поясу, тобто за годинником телефона. */
function span(time, min, now) { const [h, m] = time.split(":").map(Number), d = new Date(now), a = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m); if (a <= d) a.setDate(a.getDate() + 1); const f = (x) => `${x.getFullYear()}${two(x.getMonth() + 1)}${two(x.getDate())}T${two(x.getHours())}${two(x.getMinutes())}00`; return { from: f(a), to: f(new Date(a.getTime() + min * 6e4)) }; }
export function icsFor(time, min = 20, now = Date.now()) {
  const { from, to } = span(time, min, now), stamp = new Date(now).toISOString().replace(/[-:]|\.\d+/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lad//UK", "BEGIN:VEVENT", "UID:lad-daily@lad", `DTSTAMP:${stamp}`, `DTSTART:${from}`, `DTEND:${to}`, "RRULE:FREQ=DAILY", `SUMMARY:${T}`, `URL:${URLS}`, `DESCRIPTION:${URLS}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${T}`, "TRIGGER:PT0S", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
export function googleUrl(time, min = 20, now = Date.now()) { const { from, to } = span(time, min, now), q = new URLSearchParams({ action: "TEMPLATE", text: T, dates: `${from}/${to}`, details: URLS, recur: "RRULE:FREQ=DAILY" }); return `https://calendar.google.com/calendar/render?${q}`; }
