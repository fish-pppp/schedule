// 由 scripts/sync-shared.js 从 shared/ 复制，不要直接改这个文件。
const { addDays, dayBounds, formatClock, formatDay, isWholeDays, shanghaiYmd } = require("./time.js");

const AGENDA_HORIZON_DAYS = 90;
const BLOCK_COLOR = "#8e8e93";

function blockHref(id) {
  return `/pages/block-edit/block-edit?id=${id}`;
}

function outingsHref(groupId) {
  return `/pages/outings/outings?groupId=${groupId}`;
}

function agendaDayTitle(ymd, today) {
  if (ymd === today) return { title: "今天", subtitle: formatDay(ymd) };
  if (ymd === addDays(today, 1)) return { title: "明天", subtitle: formatDay(ymd) };
  return { title: formatDay(ymd), subtitle: null };
}

function formatSlot(start, end, ymd) {
  if (!(start < end)) return "";
  if (isWholeDays(start, end)) return "全天";
  const startDay = shanghaiYmd(start);
  const lastDay = shanghaiYmd(new Date(end.getTime() - 1));
  if (startDay === lastDay) return `${formatClock(start)}–${formatClock(end)}`;
  if (ymd === startDay) return `${formatClock(start)} 开始`;
  if (ymd === lastDay) return `到 ${formatClock(end)}`;
  return "全天";
}

function coveredDays(start, end, floor, horizonEnd) {
  if (!(start < end)) return [];
  let day = shanghaiYmd(start);
  const last = shanghaiYmd(new Date(end.getTime() - 1));
  if (day < floor) day = floor;
  const days = [];
  while (day <= last && day < horizonEnd && days.length < AGENDA_HORIZON_DAYS) {
    days.push(day);
    day = addDays(day, 1);
  }
  return days;
}

function shares(groupIds, viewerGroups) {
  return groupIds.some((id) => viewerGroups.has(id));
}

/**
 * 首页日程：自己的占用和行程（带标题），以及同组的人在忙什么（按可见性规则打码）。
 * 还有人没回复邀请的行程（status 为 invited）不出现在日程里。
 */
function buildAgenda(input) {
  const floor = input.from || input.today;
  const horizonEnd = input.until || addDays(input.today, AGENDA_HORIZON_DAYS);
  const until = dayBounds(horizonEnd).start;
  const notBefore = input.from ? dayBounds(floor).start : input.now;
  const viewerGroups = new Set(input.groups.map((group) => group.id));
  const groupById = new Map(input.groups.map((group) => [group.id, group]));
  const outingById = new Map(input.outings.map((outing) => [outing.id, outing]));

  const pending = new Set();
  for (const rsvp of input.rsvps) {
    if (rsvp.status === "invited") pending.add(rsvp.outingId);
  }

  const days = new Map();
  const ensure = (ymd) => {
    const existing = days.get(ymd);
    if (existing) return existing;
    const heading = agendaDayTitle(ymd, input.today);
    const created = {
      day: { ymd, title: heading.title, subtitle: heading.subtitle, mine: [], others: [] },
      mine: [],
      others: [],
    };
    days.set(ymd, created);
    return created;
  };

  const open = (start, end) => start < until && end > notBefore;

  for (const block of input.blocks) {
    if (block.userId !== input.viewerId) continue;
    if (!open(block.startAt, block.endAt)) continue;
    for (const ymd of coveredDays(block.startAt, block.endAt, floor, horizonEnd)) {
      ensure(ymd).mine.push({
        key: `block-${block.id}-${ymd}`,
        title: block.title,
        when: formatSlot(block.startAt, block.endAt, ymd),
        meta: "占用",
        place: null,
        color: BLOCK_COLOR,
        href: blockHref(block.id),
        at: block.startAt.getTime(),
      });
    }
  }

  for (const rsvp of input.rsvps) {
    if (rsvp.userId !== input.viewerId) continue;
    if (rsvp.status !== "going" && rsvp.status !== "maybe") continue;
    if (pending.has(rsvp.outingId)) continue;
    const outing = outingById.get(rsvp.outingId);
    if (!outing || !open(outing.startAt, outing.endAt)) continue;
    const group = groupById.get(outing.groupId);
    for (const ymd of coveredDays(outing.startAt, outing.endAt, floor, horizonEnd)) {
      ensure(ymd).mine.push({
        key: `outing-${outing.id}-${ymd}`,
        title: outing.title,
        when: formatSlot(outing.startAt, outing.endAt, ymd),
        meta: group ? (rsvp.status === "maybe" ? `${group.name} · 可能` : group.name) : "行程",
        place: outing.place,
        color: group ? group.color : "#007aff",
        href: outingsHref(outing.groupId),
        at: outing.startAt.getTime(),
      });
    }
  }

  for (const person of input.people) {
    if (person.userId === input.viewerId) continue;
    if (!shares(person.groupIds, viewerGroups)) continue;

    for (const block of input.blocks) {
      if (block.userId !== person.userId || !open(block.startAt, block.endAt)) continue;
      const hidden = block.hideTitle;
      for (const ymd of coveredDays(block.startAt, block.endAt, floor, horizonEnd)) {
        ensure(ymd).others.push({
          key: `${person.userId}-block-${block.id}-${ymd}`,
          name: person.name,
          when: formatSlot(block.startAt, block.endAt, ymd),
          label: hidden ? "忙碌" : block.title,
          place: null,
          href: null,
          at: block.startAt.getTime(),
        });
      }
    }

    for (const rsvp of input.rsvps) {
      if (rsvp.userId !== person.userId) continue;
      if (rsvp.status !== "going" && rsvp.status !== "maybe") continue;
      if (pending.has(rsvp.outingId)) continue;
      const outing = outingById.get(rsvp.outingId);
      if (!outing || !open(outing.startAt, outing.endAt)) continue;
      const detail = viewerGroups.has(outing.groupId);
      for (const ymd of coveredDays(outing.startAt, outing.endAt, floor, horizonEnd)) {
        ensure(ymd).others.push({
          key: `${person.userId}-outing-${outing.id}-${ymd}`,
          name: person.name,
          when: formatSlot(outing.startAt, outing.endAt, ymd),
          label: detail ? outing.title : rsvp.status === "maybe" ? "可能忙" : "忙碌",
          place: detail ? outing.place : null,
          href: detail ? outingsHref(outing.groupId) : null,
          at: outing.startAt.getTime(),
        });
      }
    }
  }

  const ordered = [...days.values()].sort((a, b) => a.day.ymd.localeCompare(b.day.ymd));
  return ordered
    .map((entry) => {
      entry.mine.sort((a, b) => a.at - b.at || a.key.localeCompare(b.key));
      entry.others.sort((a, b) => a.at - b.at || a.name.localeCompare(b.name, "zh") || a.key.localeCompare(b.key));
      return {
        ...entry.day,
        mine: entry.mine.map((item) => ({
          key: item.key,
          title: item.title,
          when: item.when,
          meta: item.meta,
          place: item.place,
          color: item.color,
          href: item.href,
        })),
        others: entry.others.map((item) => ({
          key: item.key,
          name: item.name,
          when: item.when,
          label: item.label,
          place: item.place,
          href: item.href,
        })),
      };
    })
    .filter((day) => day.mine.length > 0 || day.others.length > 0);
}

module.exports = { AGENDA_HORIZON_DAYS, agendaDayTitle, formatSlot, buildAgenda };
