import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, loadData, outputFile } from "../build.mjs";
import { pages } from "../src/pages/index.mjs";
import eventsPage from "../src/pages/events.mjs";

let homeHtml;
let eventsHtml;
let pastEvents;

before(async () => {
  const outDir = await mkdtemp(join(tmpdir(), "gdg-events-"));
  await build(outDir);
  homeHtml = await readFile(join(outDir, outputFile("/")), "utf8");
  eventsHtml = await readFile(join(outDir, outputFile("/events/")), "utf8");
  ({ pastEvents } = await loadData());
});

test("/events/ is registered in the page registry and linked from the home page", () => {
  const entry = pages.find((p) => p.path === "/events/");
  assert.ok(entry, "expected /events/ in src/pages/index.mjs");
  assert.equal(entry.navLabel, "Past events");
  assert.ok(homeHtml.includes('href="/events/"'), "home page should link to /events/");
  assert.ok(homeHtml.includes("Past events"), "home page nav should show Past events");
});

test("renders past events sorted newest first without mutating input", () => {
  const sample = [
    {
      date: "2025-03-10",
      title: "Oldest session",
      format: "In person",
      url: "https://example.com/oldest",
      slides: "",
      recording: "",
    },
    {
      date: "2026-12-01",
      title: "Newest session",
      format: "Online",
      url: "https://example.com/newest",
      slides: "",
      recording: "",
    },
    {
      date: "2026-06-15",
      title: "Middle session",
      format: "In person",
      url: "https://example.com/middle",
      slides: "",
      recording: "",
    },
  ];
  const originalOrder = sample.map((e) => e.date);
  const html = eventsPage.render({ pastEvents: sample });

  assert.deepEqual(
    sample.map((e) => e.date),
    originalOrder,
    "render() should not mutate the input array"
  );

  const newestIdx = html.indexOf("Newest session");
  const middleIdx = html.indexOf("Middle session");
  const oldestIdx = html.indexOf("Oldest session");
  assert.ok(newestIdx !== -1 && middleIdx !== -1 && oldestIdx !== -1);
  assert.ok(newestIdx < middleIdx && middleIdx < oldestIdx, "events must be sorted newest first");
});

test("built /events/ page lists data/past-events.json newest first with date, title and format", () => {
  const sorted = [...pastEvents].sort((a, b) => b.date.localeCompare(a.date));
  let previousIndex = -1;
  for (const event of sorted) {
    const idx = eventsHtml.indexOf(event.title);
    assert.ok(idx > previousIndex, `expected "${event.title}" after previous event`);
    previousIndex = idx;
    assert.ok(eventsHtml.includes(`datetime="${event.date}"`), `missing date for ${event.title}`);
    assert.ok(eventsHtml.includes(event.format), `missing format for ${event.title}`);
  }
});

test("omits slides link when an event has no slides link", () => {
  const html = eventsPage.render({
    pastEvents: [
      {
        date: "2026-10-01",
        title: "No slides event",
        format: "Online",
        url: "https://example.com/event",
        slides: "",
        recording: "https://example.com/recording",
      },
    ],
  });

  assert.ok(html.includes('href="https://example.com/event"'));
  assert.ok(html.includes('href="https://example.com/recording"'));
  assert.doesNotMatch(html, />\s*Slides\s*</i, "should not render a Slides link when slides is empty");
  assert.doesNotMatch(html, /href=""/, "should never render an empty href");
});

test("renders event page, slides and recording links when all are provided and omits all when empty", () => {
  const withAll = eventsPage.render({
    pastEvents: [
      {
        date: "2026-11-11",
        title: "Full links event",
        format: "In person",
        url: "https://example.com/event",
        slides: "https://example.com/slides",
        recording: "https://example.com/recording",
      },
    ],
  });
  assert.ok(withAll.includes('<a href="https://example.com/event">Event page</a>'));
  assert.ok(withAll.includes('<a href="https://example.com/slides">Slides</a>'));
  assert.ok(withAll.includes('<a href="https://example.com/recording">Recording</a>'));

  const withNone = eventsPage.render({
    pastEvents: [
      {
        date: "2026-11-12",
        title: "No links event",
        format: "Online",
        url: "",
        slides: "",
        recording: "",
      },
    ],
  });
  assert.doesNotMatch(withNone, /<a\b/, "should render no anchor tags when all links are empty");
});

test("escapes HTML special characters in event data", () => {
  const html = eventsPage.render({
    pastEvents: [
      {
        date: "2026-08-01",
        title: '<script>alert("xss")</script> & Cloud',
        format: "In person & <b>live</b>",
        url: "https://example.com/e?a=1&b=2",
        slides: "",
        recording: "",
      },
    ],
  });
  assert.doesNotMatch(html, /<script>/);
  assert.ok(html.includes("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; Cloud"));
  assert.ok(html.includes("In person &amp; &lt;b&gt;live&lt;/b&gt;"));
  assert.ok(html.includes('href="https://example.com/e?a=1&amp;b=2"'));
});
