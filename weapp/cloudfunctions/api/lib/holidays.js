// 由 scripts/sync-shared.js 从 shared/ 复制，不要直接改这个文件。
const { addDays } = require("./time.js");

/**
 * 法定节假日和调休上班日。每年按国务院办公厅关于部分节假日安排的通知填写：
 * 2024 https://www.gov.cn/zhengce/zhengceku/202310/content_6911528.htm
 * 2025 https://www.gov.cn/zhengce/zhengceku/202411/content_6986383.htm
 * 2026 https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm
 * 通知发布前先不填那一年。调休日没法从日历推算。
 */
const SHORT_NAME = {
  元旦: "元旦",
  春节: "春节",
  清明节: "清明",
  劳动节: "劳动节",
  端午节: "端午",
  中秋节: "中秋",
  国庆节: "国庆",
};

const days = new Map();

function through(start, end) {
  const result = [];
  for (let ymd = start; ymd <= end; ymd = addDays(ymd, 1)) result.push(ymd);
  return result;
}

function fill(name, off, work) {
  for (const ymd of off) days.set(ymd, { name, off: true });
  for (const ymd of work || []) days.set(ymd, { name, off: false });
}

fill("元旦", ["2024-01-01"]);
fill("春节", through("2024-02-10", "2024-02-17"), ["2024-02-04", "2024-02-18"]);
fill("清明节", through("2024-04-04", "2024-04-06"), ["2024-04-07"]);
fill("劳动节", through("2024-05-01", "2024-05-05"), ["2024-04-28", "2024-05-11"]);
fill("端午节", ["2024-06-10"]);
fill("中秋节", through("2024-09-15", "2024-09-17"), ["2024-09-14"]);
fill("国庆节", through("2024-10-01", "2024-10-07"), ["2024-09-29", "2024-10-12"]);

fill("元旦", ["2025-01-01"]);
fill("春节", through("2025-01-28", "2025-02-04"), ["2025-01-26", "2025-02-08"]);
fill("清明节", through("2025-04-04", "2025-04-06"));
fill("劳动节", through("2025-05-01", "2025-05-05"), ["2025-04-27"]);
fill("端午节", through("2025-05-31", "2025-06-02"));
fill("国庆节", through("2025-10-01", "2025-10-08"), ["2025-09-28", "2025-10-11"]);
// 2025 年国庆和中秋合并放假，10 月 6 日是中秋当天。
days.set("2025-10-06", { name: "中秋节", off: true });

fill("元旦", through("2026-01-01", "2026-01-03"), ["2026-01-04"]);
fill("春节", through("2026-02-15", "2026-02-23"), ["2026-02-14", "2026-02-28"]);
fill("清明节", through("2026-04-04", "2026-04-06"));
fill("劳动节", through("2026-05-01", "2026-05-05"), ["2026-05-09"]);
fill("端午节", through("2026-06-19", "2026-06-21"));
fill("中秋节", through("2026-09-25", "2026-09-27"));
fill("国庆节", through("2026-10-01", "2026-10-07"), ["2026-09-20", "2026-10-10"]);

function holidayOn(ymd) {
  const found = days.get(ymd);
  if (!found) return null;
  const short = SHORT_NAME[found.name];
  if (!short) return null;
  return { name: found.name, short, off: found.off };
}

/** 月历格子里的字：节日简称，或调休上班的「班」。 */
function holidayCellText(ymd) {
  const holiday = holidayOn(ymd);
  if (!holiday) return null;
  return holiday.off ? holiday.short : "班";
}

/** 日期标题下的一句话。 */
function holidayPhrase(ymd) {
  const holiday = holidayOn(ymd);
  if (!holiday) return null;
  return holiday.off ? holiday.name : `${holiday.name}，调休上班`;
}

/** 日期数字是否标红：法定休息日标红，调休上班日（包括周日）不标红，其他周日标红。 */
function isMarkedRestDay(ymd, sunday) {
  const holiday = holidayOn(ymd);
  if (holiday) return holiday.off;
  return sunday;
}

module.exports = { holidayOn, holidayCellText, holidayPhrase, isMarkedRestDay };
