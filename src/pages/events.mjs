import { esc, formatDate } from "../html.mjs";

function renderEventLinks(event) {
  const links = [
    { href: event.url?.trim(), label: "Event page" },
    { href: event.slides?.trim(), label: "Slides" },
    { href: event.recording?.trim(), label: "Recording" },
  ].filter((link) => Boolean(link.href));

  if (links.length === 0) return "";

  const items = links
    .map((link) => `<li><a href="${esc(link.href)}">${esc(link.label)}</a></li>`)
    .join("");
  return `\n    <ul class="event-links">${items}</ul>`;
}

function renderEvent(event) {
  const format = event.format?.trim();
  const formatHtml = format ? `\n      <span class="badge">${esc(format)}</span>` : "";
  return `<li class="card event-item">
    <div class="event-meta">
      <time class="date" datetime="${esc(event.date)}">${esc(formatDate(event.date))}</time>${formatHtml}
    </div>
    <h2>${esc(event.title)}</h2>${renderEventLinks(event)}
  </li>`;
}

export default {
  path: "/events/",
  title: "Past events",
  navLabel: "Past events",
  description: "Past GDG Cloud Riyadh sessions, slides and recordings.",
  render({ pastEvents }) {
    const sorted = [...pastEvents].sort((a, b) => b.date.localeCompare(a.date));
    if (sorted.length === 0) {
      return `<p class="lead">No past events yet.</p>`;
    }
    const items = sorted.map(renderEvent).join("\n");
    return `<p class="lead">Sessions from GDG Cloud Riyadh, newest first.</p>
<ul class="event-list">
${items}
</ul>`;
  },
};
