import assert from "node:assert/strict";
import test from "node:test";

import { isBackwards, moveStart, quickDays, rangeFrom, slotOn, submittedRange, type TimeRange } from "./time-range.ts";

const evening: TimeRange = {
  startDate: "2026-10-15",
  startTime: "19:00",
  endDate: "2026-10-15",
  endTime: "22:00",
  whole: false,
};

test("moving the start keeps the length, across midnight too", () => {
  assert.deepEqual(moveStart(evening, { startDate: "2026-10-31" }), {
    ...evening,
    startDate: "2026-10-31",
    endDate: "2026-10-31",
  });
  const late = moveStart(evening, { startTime: "22:30" });
  assert.deepEqual([late.endDate, late.endTime], ["2026-10-16", "01:30"]);
});

test("moving a whole-day range keeps its number of days", () => {
  const trip = { ...evening, endDate: "2026-10-17", whole: true };
  assert.equal(moveStart(trip, { startDate: "2026-10-30" }).endDate, "2026-11-01");
});

test("a backwards range does not drag the end along", () => {
  const broken = { ...evening, endTime: "18:00" };
  assert.equal(isBackwards(broken), true);
  assert.equal(moveStart(broken, { startTime: "17:00" }).endTime, "18:00");
});

test("whole days submit up to the next midnight and read back the same", () => {
  const trip = { ...evening, endDate: "2026-10-17", whole: true };
  const sent = submittedRange(trip);
  assert.deepEqual(sent, { startDate: "2026-10-15", startTime: "00:00", endDate: "2026-10-18", endTime: "00:00" });
  const back = rangeFrom(new Date("2026-10-15T00:00:00+08:00"), new Date("2026-10-18T00:00:00+08:00"));
  assert.deepEqual([back.whole, back.startDate, back.endDate], [true, "2026-10-15", "2026-10-17"]);
});

test("quick days never repeat today or tomorrow", () => {
  assert.deepEqual(quickDays("2026-10-15").map((day) => day.ymd), ["2026-10-15", "2026-10-16", "2026-10-17", "2026-10-18"]);
  assert.deepEqual(quickDays("2026-10-17").map((day) => day.ymd), ["2026-10-17", "2026-10-18", "2026-10-24", "2026-10-25"]);
});

test("a slot is two hours, or as long as the free gap allows", () => {
  const clocks = (range: TimeRange) => [range.startTime, range.endTime, range.endDate];
  assert.deepEqual(clocks(slotOn("2026-10-15")), ["14:00", "16:00", "2026-10-15"]);
  assert.deepEqual(clocks(slotOn("2026-10-15", "18:20", "23:00")), ["18:20", "20:20", "2026-10-15"]);
  assert.deepEqual(clocks(slotOn("2026-10-15", "22:00", "23:00")), ["22:00", "23:00", "2026-10-15"]);
  assert.deepEqual(clocks(slotOn("2026-10-15", "25:99", "nope")), ["14:00", "16:00", "2026-10-15"]);
});
