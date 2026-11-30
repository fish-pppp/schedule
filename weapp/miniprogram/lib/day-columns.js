// 由 scripts/sync-shared.js 从 shared/ 复制，不要直接改这个文件。
const { dayBounds, formatClock, isYmd } = require("./time.js");
const { overlaps } = require("./visibility.js");

function entryLabel(entry) {
  if (entry.level === "busy") return "忙碌";
  if (entry.level === "maybe") return "可能忙";
  const title = entry.title ? entry.title.trim() : "";
  return title ? title : "忙碌";
}

function entryNotes(entry) {
  const notes = [];
  if (entry.level === "detail" && entry.place && entry.place.trim()) notes.push(entry.place.trim());
  if (entry.level === "detail" && entry.status === "maybe") notes.push("可能参加");
  return notes.join(" · ");
}

function entryTime(day, entry) {
  const bounds = dayBounds(day);
  const startsBefore = entry.startAt < bounds.start;
  const endsAfter = entry.endAt > bounds.end;
  const startText = startsBefore ? "00:00" : formatClock(entry.startAt);
  const endText = endsAfter || entry.endAt.getTime() === bounds.end.getTime() ? "24:00" : formatClock(entry.endAt);
  const note = startsBefore && endsAfter ? "跨天" : startsBefore ? "从前一天" : endsAfter ? "到后一天" : "";
  return note ? `${startText}–${endText}（${note}）` : `${startText}–${endText}`;
}

function isUncertain(entry) {
  return entry.level === "maybe" || entry.status === "maybe";
}

function mergePeople(active) {
  const people = [];
  for (const mark of [...active].sort((a, b) => a.order - b.order)) {
    const existing = people.find((person) => person.userId === mark.person.userId);
    if (!existing) {
      people.push({ ...mark.person });
      continue;
    }
    if (!existing.label.split("、").includes(mark.person.label)) existing.label = `${existing.label}、${mark.person.label}`;
    existing.timeLabel = `${existing.timeLabel}；${mark.person.timeLabel}`;
    if (mark.person.notes && !existing.notes.split(" · ").includes(mark.person.notes)) {
      existing.notes = existing.notes ? `${existing.notes} · ${mark.person.notes}` : mark.person.notes;
    }
    existing.uncertain = existing.uncertain && mark.person.uncertain;
  }
  return people;
}

/** 竖向的一天，00:00–24:00。同一时间段有安排的人并排放在一行里。 */
function buildDayColumns(day, members) {
  if (!isYmd(day)) return [];
  const bounds = dayBounds(day);
  const startMs = bounds.start.getTime();
  const endMs = bounds.end.getTime();
  const span = endMs - startMs;
  if (span <= 0) return [];

  const marks = [];
  let order = 0;
  for (const member of members) {
    for (const entry of member.entries) {
      if (!overlaps(entry.startAt, entry.endAt, bounds.start, bounds.end)) continue;
      const start = Math.max(entry.startAt.getTime(), startMs);
      const end = Math.min(entry.endAt.getTime(), endMs);
      if (start >= end) continue;
      marks.push({
        start,
        end,
        order,
        person: {
          userId: member.userId,
          name: member.name,
          color: member.color,
          label: entryLabel(entry),
          timeLabel: entryTime(day, entry),
          notes: entryNotes(entry),
          uncertain: isUncertain(entry),
        },
      });
      order += 1;
    }
  }
  if (marks.length === 0) return [];

  const times = [...new Set(marks.flatMap((mark) => [mark.start, mark.end]))].sort((a, b) => a - b);
  const columns = [];
  let current = null;

  const flush = () => {
    if (!current) return;
    columns.push({
      startRatio: (current.start - startMs) / span,
      endRatio: (current.end - startMs) / span,
      people: current.people,
    });
    current = null;
  };

  for (let index = 0; index < times.length - 1; index += 1) {
    const t0 = times[index];
    const t1 = times[index + 1];
    if (t0 === undefined || t1 === undefined || t1 <= t0) continue;
    const active = marks.filter((mark) => mark.start <= t0 && mark.end >= t1);
    if (active.length === 0) {
      flush();
      continue;
    }
    const people = mergePeople(active);
    const signature = people
      .map((person) => `${person.userId}:${person.uncertain ? "maybe" : "busy"}:${person.label}:${person.notes}`)
      .join("|");
    if (current && current.signature === signature) {
      current.end = t1;
      continue;
    }
    flush();
    current = { start: t0, end: t1, people, signature };
  }
  flush();
  return columns;
}

module.exports = { buildDayColumns };
