import { esc, formatDate } from "../html.mjs";

const STATUS_LABELS = {
  draft: "Draft — date may move",
  planned: "Planned — date may move",
};

export default {
  path: "/calendar/",
  title: "2027 Calendar",
  navLabel: "Calendar",
  description: "The 2027 event schedule for GDG Cloud Riyadh.",
  render({ events2027 }) {
    const sorted = [...events2027].sort((a, b) => a.date.localeCompare(b.date));
    const items = sorted
      .map((event) => {
        const statusLabel = STATUS_LABELS[event.status];
        const badgeHtml = statusLabel
          ? `<span class="status-badge">${esc(statusLabel)}</span>`
          : "";
        const registerHtml = event.url
          ? `<p><a href="${esc(event.url)}">Register</a></p>`
          : "";
        return `  <li>
    <article class="card event-card">
      <div class="event-meta">
        <p class="date">${esc(formatDate(event.date))}, ${esc(event.time)}</p>
        ${badgeHtml}
      </div>
      <h2>${esc(event.title)}</h2>
      <p>${esc(event.summary)}</p>
      ${registerHtml}
    </article>
  </li>`;
      })
      .join("\n");

    return `<p class="lead">Upcoming GDG Cloud Riyadh events for 2027. Draft and planned dates may move.</p>
<ol class="event-list">
${items}
</ol>`;
  },
};
