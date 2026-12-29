// The page registry. Every page the site builds is listed here, in nav order.
// To add a page: create src/pages/<name>.mjs exporting { path, title, navLabel, render },
// then import it and add it to this array. The tests pick it up automatically.
import home from "./home.mjs";
import calendar from "./calendar.mjs";
import events from "./events.mjs";

export const pages = [home, calendar, events];
