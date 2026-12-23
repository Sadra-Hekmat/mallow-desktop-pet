import process from "node:process";
import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ReminderStore } from "../dist/desktop/reminder-store.js";

function fixture(t, start) {
  const dir = mkdtempSync(join(tmpdir(), "mallow-reminders-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "reminders.json");
  let time = new Date(start).getTime();
  return {
    path,
    open: () => new ReminderStore(path, () => time),
    set: (value) => {
      time = new Date(value).getTime();
    },
    advance: (minutes) => {
      time += minutes * 60_000;
    },
  };
}

test("one-time reminder, persistent snooze and completion", (t) => {
  const f = fixture(t, "2026-12-22T09:00");
  let store = f.open();
  const item = store.add({
    title: "Lunch",
    note: "<plain>",
    repeat: "none",
    dueAt: "2026-12-22T09:05",
  });
  assert.equal(store.takeDue(), null);
  f.advance(5);
  const card = store.takeDue();
  assert.equal(card.reminderId, item.id);
  assert.equal(store.takeDue(), null);
  assert.equal(store.act(card.id, "snooze5"), true);
  store = f.open();
  f.advance(4);
  assert.equal(store.takeDue(), null);
  f.advance(1);
  assert.equal(store.takeDue().id, card.id);
  assert.equal(store.act(card.id, "done"), true);
  assert.equal(store.act(card.id, "dismiss"), false);
  assert.equal(f.open().nextDue(), null);
});

test("restarts allow one quiet retry and never repeat an acted occurrence", (t) => {
  const f = fixture(t, "2026-12-22T09:00");
  const store = f.open();
  store.add({ title: "Test", repeat: "none", dueAt: "2026-12-22T09:00" });
  const first = store.takeDue();
  const retry = f.open().takeDue();
  assert.equal(retry.id, first.id);
  assert.equal(retry.quiet, true);
  assert.equal(f.open().takeDue(), null);
});

test("sleep coalesces missed prompts, next daily occurrence remains scheduled", (t) => {
  const f = fixture(t, "2026-12-22T08:00");
  const store = f.open();
  store.add({ title: "Tea", repeat: "daily", dueAt: "09:00" });
  store.add({ title: "Lunch", repeat: "daily", dueAt: "12:00" });
  f.set("2026-12-24T13:00");
  const card = store.takeDue(true);
  assert.equal(card.quiet, true);
  assert.equal(store.act(card.id, "dismiss"), true);
  assert.equal(store.takeDue(), null);
  assert.equal(store.nextDue(), new Date("2026-12-25T09:00").getTime());
});

test("DST moves a nonexistent local daily time forward and avoids fall-back duplication", (t) => {
  const previous = process.env.TZ;
  process.env.TZ = "Europe/Berlin";
  t.after(() => {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  });
  const f = fixture(t, "2026-03-29T00:00");
  const store = f.open();
  store.add({ title: "Spring", repeat: "daily", dueAt: "02:30" });
  assert.equal(store.nextDue(), Date.parse("2026-03-29T03:30+02:00"));
  f.set("2026-03-29T03:30");
  const card = store.takeDue();
  store.act(card.id, "done");
  assert.equal(store.nextDue(), Date.parse("2026-03-30T02:30+02:00"));
  f.set("2026-10-25T02:30+02:00");
  const fall = store.takeDue(true);
  store.act(fall.id, "done");
  f.set("2026-10-25T02:30+01:00");
  assert.equal(store.takeDue(), null);
  assert.equal(store.nextDue(), Date.parse("2026-10-26T02:30+01:00"));
});

test("invalid inputs do not mutate saved data and changes remain local", (t) => {
  const f = fixture(t, "2026-12-22T08:00");
  const store = f.open();
  const item = store.add({ title: "Tea", repeat: "daily", dueAt: "09:00" });
  const before = readFileSync(f.path, "utf8");
  for (const input of [
    { title: "", repeat: "daily", dueAt: "09:00" },
    { title: "Tea", repeat: "daily", dueAt: "24:00" },
    { title: "Tea", repeat: "none", dueAt: "2026-02-29T09:00" },
    { title: "x".repeat(101), repeat: "daily", dueAt: "09:00" },
  ])
    assert.throws(() => store.add(input), TypeError);
  assert.equal(readFileSync(f.path, "utf8"), before);
  const edited = store.edit(item.id, {
    title: "Coffee",
    repeat: "daily",
    dueAt: "10:00",
  });
  assert.equal(store.nextDue(), new Date("2026-12-22T10:00").getTime());
  assert.equal(store.remove(edited.id), true);
  assert.deepEqual(f.open().list(), []);
});

test("time-zone changes preserve local daily time without replaying a handled date", (t) => {
  const previous = process.env.TZ;
  process.env.TZ = "Europe/Berlin";
  t.after(() => {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  });
  const f = fixture(t, "2026-12-22T08:00");
  const store = f.open();
  store.add({ title: "Tea", repeat: "daily", dueAt: "09:00" });
  f.set("2026-12-22T09:00");
  const card = store.takeDue();
  store.act(card.id, "done");
  process.env.TZ = "America/New_York";
  assert.equal(store.nextDue(), Date.parse("2026-12-23T09:00-05:00"));
  f.set("2026-12-23T09:00");
  assert.notEqual(store.takeDue().id, card.id);
});

test("recovery preserves invalid primary and never resurrects deleted reminders", (t) => {
  const f = fixture(t, "2026-12-22T08:00");
  const store = f.open();
  const item = store.add({ title: "Tea", repeat: "daily", dueAt: "09:00" });
  const kept = store.add({ title: "Lunch", repeat: "daily", dueAt: "12:00" });
  store.remove(item.id);
  writeFileSync(f.path, "{bad");
  assert.deepEqual(f.open().list(), [kept]);
  assert.ok(
    readdirSync(join(f.path, "..")).some((name) =>
      name.startsWith("reminders.json.invalid-"),
    ),
  );
});
