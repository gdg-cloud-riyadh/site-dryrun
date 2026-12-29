import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, loadData, outputFile } from "../build.mjs";
import { esc, formatDate } from "../src/html.mjs";
import { pages } from "../src/pages/index.mjs";
import calendar from "../src/pages/calendar.mjs";

let homeHtml;
let calendarHtml;
let data;

before(async () => {
  const outDir = await mkdtemp(join(tmpdir(), "gdg-calendar-"));
  await build(outDir);
  data = await loadData();
  homeHtml = await readFile(join(outDir, outputFile("/")), "utf8");
  calendarHtml = await readFile(join(outDir, outputFile("/calendar/")), "utf8");
});

test("/calendar/ is registered in the page registry and appears in the nav", () => {
  const entry = pages.find((p) => p.path === "/calendar/");
  assert.ok(entry, "/calendar/ must be registered in src/pages/index.mjs");
  assert.equal(entry.navLabel, "Calendar");
  assert.match(homeHtml, /<nav[\s\S]*href="\/calendar\/"[^>]*>Calendar<\/a>[\s\S]*<\/nav>/);
  assert.match(homeHtml, /<main[\s\S]*href="\/calendar\/"[\s\S]*<\/main>/);
});

test("calendar renders events sorted by date without mutating input", () => {
  const unsorted = [
    {
      date: "2027-04-27",
      time: "8:00 PM Riyadh time",
      title: "April Event",
      summary: "Third chronologically",
      status: "draft",
      url: "",
    },
    {
      date: "2027-01-26",
      time: "8:00 PM Riyadh time",
      title: "January Event",
      summary: "First chronologically",
      status: "published",
      url: "https://gdg.community.dev/events/jan/",
    },
    {
      date: "2027-02-09",
      time: "10:00 PM Riyadh time",
      title: "February Event",
      summary: "Second chronologically",
      status: "planned",
      url: "",
    },
  ];
  const originalOrder = unsorted.map((e) => e.date);

  const rendered = calendar.render({ events2027: unsorted });

  assert.deepEqual(
    unsorted.map((e) => e.date),
    originalOrder,
    "render() should not mutate the input events array"
  );

  const janIdx = rendered.indexOf("January Event");
  const febIdx = rendered.indexOf("February Event");
  const aprIdx = rendered.indexOf("April Event");
  assert.ok(janIdx !== -1 && febIdx !== -1 && aprIdx !== -1, "all events must appear");
  assert.ok(janIdx < febIdx && febIdx < aprIdx, "events must appear in ascending date order");
});

test("draft and planned events show a status label and published events show a Register link", () => {
  const rendered = calendar.render({
    events2027: [
      {
        date: "2027-01-26",
        time: "8:00 PM Riyadh time",
        title: "Published Talk",
        summary: "Ready for registration",
        status: "published",
        url: "https://gdg.community.dev/events/published/",
      },
      {
        date: "2027-02-02",
        time: "8:00 PM Riyadh time",
        title: "Draft Talk",
        summary: "Still being finalized",
        status: "draft",
        url: "",
      },
      {
        date: "2027-02-09",
        time: "10:00 PM Riyadh time",
        title: "Planned Talk",
        summary: "Tentatively on the schedule",
        status: "planned",
        url: "",
      },
    ],
  });

  const articles = rendered.match(/<article[\s\S]*?<\/article>/g) ?? [];
  assert.equal(articles.length, 3);

  const [publishedCard, draftCard, plannedCard] = articles;

  assert.match(
    publishedCard,
    /<a href="https:\/\/gdg\.community\.dev\/events\/published\/">Register<\/a>/
  );
  assert.doesNotMatch(publishedCard, /status-badge/);

  assert.match(draftCard, /class="status-badge"[^>]*>Draft — date may move</);
  assert.doesNotMatch(draftCard, />Register</);

  assert.match(plannedCard, /class="status-badge"[^>]*>Planned — date may move</);
  assert.doesNotMatch(plannedCard, />Register</);
});

test("built /calendar/ page lists every 2027 event with formatted dates, times and summaries", () => {
  const expected = [...data.events2027].sort((a, b) => a.date.localeCompare(b.date));
  let lastIdx = -1;
  for (const event of expected) {
    const formatted = formatDate(event.date);
    const idx = calendarHtml.indexOf(formatted);
    assert.ok(idx > lastIdx, `expected ${event.date} (${formatted}) in date order`);
    lastIdx = idx;
    assert.ok(calendarHtml.includes(esc(event.time)), `missing time for ${event.title}`);
    assert.ok(calendarHtml.includes(esc(event.title)), `missing title for ${event.title}`);
    assert.ok(calendarHtml.includes(esc(event.summary)), `missing summary for ${event.title}`);
  }
});

test("calendar escapes HTML characters from event data", () => {
  const rendered = calendar.render({
    events2027: [
      {
        date: "2027-05-01",
        time: '8:00 PM "Riyadh"',
        title: "Agents & <Tools>",
        summary: "Use <script>alert(1)</script> safely",
        status: "published",
        url: "https://gdg.community.dev/?a=1&b=2",
      },
    ],
  });

  assert.doesNotMatch(rendered, /<script>/);
  assert.ok(rendered.includes("Agents &amp; &lt;Tools&gt;"));
  assert.ok(rendered.includes("8:00 PM &quot;Riyadh&quot;"));
  assert.ok(rendered.includes('href="https://gdg.community.dev/?a=1&amp;b=2"'));
});
