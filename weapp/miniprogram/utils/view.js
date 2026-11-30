// 页面里用到的展示逻辑：月历格子、时间文字、表单默认值。
const time = require("../lib/time.js");
const holidays = require("../lib/holidays.js");

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

function holidayInfo(ymd) {
  const holiday = holidays.holidayOn(ymd);
  return {
    holidayText: holidays.holidayCellText(ymd) || "",
    holidayPhrase: holidays.holidayPhrase(ymd) || "",
    holidayOff: holiday ? holiday.off : false,
  };
}

/** 月历的一个格子的基础信息（不含内容）。 */
function baseCell(ymd, month, today, selected) {
  const sunday = time.shanghaiWeekdayIndex(time.shanghaiDate(ymd, "12:00")) === 0;
  return Object.assign(
    {
      ymd,
      num: Number(ymd.slice(8, 10)),
      inMonth: time.monthKeyOf(ymd) === month,
      isToday: ymd === today,
      rest: holidays.isMarkedRestDay(ymd, sunday),
      selected: ymd === selected,
    },
    holidayInfo(ymd),
  );
}

function chunkWeeks(cells) {
  const weeks = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push({ key: cells[index].ymd, cells: cells.slice(index, index + 7) });
  }
  return weeks;
}

function rangeText(startMs, endMs) {
  return time.formatRange(new Date(startMs), new Date(endMs));
}

/** 把一段时间变成时间选择组件的初始值。全天的结束日是包含在内的最后一天。 */
function pickerValue(startMs, endMs) {
  const start = new Date(startMs);
  const end = new Date(endMs);
  const allDay = time.isWholeDays(start, end);
  return {
    allDay,
    startDay: time.shanghaiYmd(start),
    endDay: allDay ? time.addDays(time.shanghaiYmd(end), -1) : time.shanghaiYmd(end),
    startTime: allDay ? "09:00" : time.formatClock(start),
    endTime: allDay ? "18:00" : time.formatClock(end),
  };
}

function defaultPicker(day, startTime, endTime) {
  return { allDay: false, startDay: day, endDay: day, startTime, endTime };
}

/** 选择组件的值 → 提交给云函数的 startDate/startTime/endDate/endTime。 */
function rangeInput(value) {
  if (value.allDay) {
    return {
      startDate: value.startDay,
      startTime: "00:00",
      endDate: time.addDays(value.endDay, 1),
      endTime: "00:00",
    };
  }
  return { startDate: value.startDay, startTime: value.startTime, endDate: value.endDay, endTime: value.endTime };
}

function rangeInvalid(value) {
  const input = rangeInput(value);
  return `${input.endDate}T${input.endTime}` <= `${input.startDate}T${input.startTime}`;
}

module.exports = {
  WEEKDAYS,
  holidayInfo,
  baseCell,
  chunkWeeks,
  rangeText,
  pickerValue,
  defaultPicker,
  rangeInput,
  rangeInvalid,
};
