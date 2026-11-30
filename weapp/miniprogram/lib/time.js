// 由 scripts/sync-shared.js 从 shared/ 复制，不要直接改这个文件。
// 北京时间工具。中国 1991 年后没有夏令时，固定 UTC+8，所以直接做偏移计算，
// 不依赖 Intl（部分安卓机的小程序运行环境不支持带时区的 Intl）。
const TIME_ZONE = "Asia/Shanghai";
const OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function pad(value) {
  return String(value).padStart(2, "0");
}

function shifted(date) {
  return new Date(date.getTime() + OFFSET_MS);
}

/** 北京时间 y-m-d h:m 对应的时刻。 */
function shanghaiDate(ymd, hm) {
  const year = Number(ymd.slice(0, 4));
  const month = Number(ymd.slice(5, 7));
  const day = Number(ymd.slice(8, 10));
  const hour = hm ? Number(hm.slice(0, 2)) : 0;
  const minute = hm ? Number(hm.slice(3, 5)) : 0;
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - OFFSET_MS);
}

function isYmd(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = shanghaiDate(value);
  return !Number.isNaN(date.getTime()) && shanghaiYmd(date) === value;
}

function isHm(value) {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function shanghaiYmd(date) {
  const s = shifted(date);
  return `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`;
}

function shanghaiWeekdayIndex(date) {
  return shifted(date).getUTCDay();
}

function addDays(ymd, days) {
  return shanghaiYmd(new Date(shanghaiDate(ymd).getTime() + days * DAY_MS));
}

function mondayOf(ymd) {
  const index = shanghaiWeekdayIndex(shanghaiDate(ymd, "12:00"));
  const delta = index === 0 ? -6 : 1 - index;
  return addDays(ymd, delta);
}

function weekDays(monday) {
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

function isMonthKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}$/.test(value) && isYmd(`${value}-01`);
}

function monthKeyOf(ymd) {
  return ymd.slice(0, 7);
}

function addMonths(month, delta) {
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5, 7)) - 1;
  const moved = new Date(Date.UTC(year, monthIndex + delta, 1));
  return `${moved.getUTCFullYear()}-${pad(moved.getUTCMonth() + 1)}`;
}

/** 以周一开头的整周月历格子。 */
function monthGrid(month) {
  const start = `${month}-01`;
  const weekday = shanghaiWeekdayIndex(shanghaiDate(start, "12:00"));
  const leading = weekday === 0 ? 6 : weekday - 1;
  const next = `${addMonths(month, 1)}-01`;
  const daysInMonth = Math.round((shanghaiDate(next).getTime() - shanghaiDate(start).getTime()) / DAY_MS);
  const cells = Math.ceil((leading + daysInMonth) / 7) * 7;
  const gridStart = addDays(start, -leading);
  return Array.from({ length: cells }, (_, index) => addDays(gridStart, index));
}

function formatMonthTitle(month) {
  return `${Number(month.slice(0, 4))}年${Number(month.slice(5, 7))}月`;
}

function formatClock(date) {
  const s = shifted(date);
  return `${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}`;
}

function isAllDay(start, end) {
  const startDay = shanghaiYmd(start);
  return formatClock(start) === "00:00" && formatClock(end) === "00:00" && shanghaiYmd(end) === addDays(startDay, 1);
}

/** 从某天零点到之后某天零点，覆盖一整天或几整天。 */
function isWholeDays(start, end) {
  return formatClock(start) === "00:00" && formatClock(end) === "00:00" && shanghaiYmd(end) > shanghaiYmd(start);
}

function formatOccupied(start, end) {
  const startDay = shanghaiYmd(start);
  const endDay = shanghaiYmd(end);
  const dayNumber = (ymd) => `${Number(ymd.slice(8, 10))}日`;
  if (isWholeDays(start, end)) {
    const last = addDays(endDay, -1);
    if (last === startDay) return `${dayNumber(startDay)} 全天`;
    return `${dayNumber(startDay)}–${dayNumber(last)} 全天`;
  }
  if (startDay === endDay) return `${dayNumber(startDay)} ${formatClock(start)}–${formatClock(end)}`;
  return `${dayNumber(startDay)} ${formatClock(start)}–${dayNumber(endDay)} ${formatClock(end)}`;
}

function dayBounds(ymd) {
  return { start: shanghaiDate(ymd), end: shanghaiDate(addDays(ymd, 1)) };
}

function currentShanghaiYmd(now) {
  return shanghaiYmd(now || new Date());
}

function formatDay(ymd) {
  const month = Number(ymd.slice(5, 7));
  const day = Number(ymd.slice(8, 10));
  return `${month}月${day}日 ${WEEKDAY_NAMES[shanghaiWeekdayIndex(shanghaiDate(ymd, "12:00"))]}`;
}

function formatRange(start, end) {
  const startDay = shanghaiYmd(start);
  const endDay = shanghaiYmd(end);
  if (isWholeDays(start, end)) {
    const last = addDays(endDay, -1);
    if (last === startDay) return `${formatDay(startDay)} 全天`;
    return `${formatDay(startDay)} – ${formatDay(last)}`;
  }
  if (startDay === endDay) {
    return `${formatDay(startDay)} ${formatClock(start)}–${formatClock(end)}`;
  }
  return `${formatDay(startDay)} ${formatClock(start)} – ${formatDay(endDay)} ${formatClock(end)}`;
}

function parseRange(input) {
  if (!isYmd(input.startDate) || !isYmd(input.endDate) || !isHm(input.startTime) || !isHm(input.endTime)) {
    return { error: "日期或时间格式不对" };
  }
  const start = shanghaiDate(input.startDate, input.startTime);
  const end = shanghaiDate(input.endDate, input.endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { error: "时间无效" };
  }
  if (end <= start) return { error: "结束时间要晚于开始时间" };
  if (end.getTime() - start.getTime() > 31 * DAY_MS) {
    return { error: "一次最长 31 天" };
  }
  return { start, end };
}

module.exports = {
  TIME_ZONE,
  shanghaiDate,
  isYmd,
  isHm,
  shanghaiYmd,
  shanghaiWeekdayIndex,
  addDays,
  mondayOf,
  weekDays,
  isMonthKey,
  monthKeyOf,
  addMonths,
  monthGrid,
  formatMonthTitle,
  isAllDay,
  isWholeDays,
  formatOccupied,
  dayBounds,
  currentShanghaiYmd,
  formatDay,
  formatClock,
  formatRange,
  parseRange,
};
