import { esc, formatDate } from "../html.mjs";

export default {
  path: "/",
  title: "GDG Cloud Riyadh",
  navLabel: "Home",
  render({ site, events2027 }) {
    const today = new Date().toISOString().slice(0, 10);
    const next = events2027
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    const nextHtml = next
      ? `<section class="card">
  <h2>Next event</h2>
  <p class="date">${esc(formatDate(next.date))}, ${esc(next.time)}</p>
  <p><strong>${esc(next.title)}</strong></p>
  <p>${esc(next.summary)}</p>
  ${next.url ? `<p><a href="${esc(next.url)}">Register</a></p>` : ""}
</section>`
      : "";
    return `<p class="lead">${esc(site.tagline)}</p>
${nextHtml}
<p><a href="/calendar/">View the full 2027 calendar</a></p>`;
  },
};
