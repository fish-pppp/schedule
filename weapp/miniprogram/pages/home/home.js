const api = require("../../utils/api.js");
const view = require("../../utils/view.js");
const time = require("../../lib/time.js");
const { agendaDayTitle } = require("../../lib/agenda.js");

function decorateDays(days) {
  return days.map((day) => Object.assign({}, day, view.holidayInfo(day.ymd)));
}

function calendarWeeks(month, today, grid, days, selected) {
  const byDay = new Map(days.map((day) => [day.ymd, day]));
  const cells = grid.map((ymd) => {
    const cell = view.baseCell(ymd, month, today, selected);
    const entry = byDay.get(ymd);
    const mine = entry ? entry.mine : [];
    const others = entry ? entry.others : [];
    const lines = mine.map((item) => ({ key: item.key, text: item.title, color: item.color, muted: false }));
    if (others.length > 0) {
      lines.push({
        key: `others-${ymd}`,
        text: others.length === 1 ? others[0].name : `${others.length}人`,
        color: "",
        muted: true,
      });
    }
    cell.lines = lines.slice(0, 2);
    cell.more = Math.max(0, lines.length - 2);
    return cell;
  });
  return view.chunkWeeks(cells);
}

Page({
  data: {
    loaded: false,
    guest: false,
    calendar: false,
    today: "",
    month: "",
    monthTitle: "",
    isThisMonth: true,
    days: [],
    weeks: [],
    weekdays: view.WEEKDAYS,
    selected: "",
    selectedDay: null,
    emptyHeading: null,
  },

  onShow() {
    this.load();
    api.refreshInboxBadge();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  load() {
    const calendar = this.data.calendar;
    const params = calendar ? { month: this.data.month || "" } : {};
    return api
      .call("agenda", params)
      .then((result) => {
        this.agenda = result;
        if (Boolean(result.guest) !== this.data.guest) this.setData({ guest: Boolean(result.guest) });
        if (calendar) this.renderCalendar(result);
        else this.setData({ loaded: true, today: result.today, days: decorateDays(result.days) });
      })
      .catch(() => this.setData({ loaded: true }));
  },

  renderCalendar(result) {
    const month = result.month;
    const selected = this.data.selected && result.grid.includes(this.data.selected) ? this.data.selected : "";
    const selectedDay = selected ? result.days.find((day) => day.ymd === selected) : null;
    const heading = selected ? Object.assign(agendaDayTitle(selected, result.today), view.holidayInfo(selected)) : null;
    this.setData({
      loaded: true,
      today: result.today,
      month,
      monthTitle: time.formatMonthTitle(month),
      isThisMonth: month === time.monthKeyOf(result.today),
      weeks: calendarWeeks(month, result.today, result.grid, result.days, selected),
      selected,
      selectedDay: selectedDay ? decorateDays([selectedDay])[0] : null,
      emptyHeading: selectedDay ? null : heading,
    });
  },

  showList() {
    if (!this.data.calendar) return;
    this.setData({ calendar: false, selected: "" });
    this.load();
  },

  showCalendar() {
    if (this.data.calendar) return;
    this.setData({ calendar: true, month: "" });
    this.load();
  },

  prevMonth() {
    this.setData({ month: time.addMonths(this.data.month, -1), selected: "" });
    this.load();
  },

  nextMonth() {
    this.setData({ month: time.addMonths(this.data.month, 1), selected: "" });
    this.load();
  },

  thisMonth() {
    this.setData({ month: "", selected: "" });
    this.load();
  },

  pickDay(event) {
    const ymd = event.currentTarget.dataset.ymd;
    this.setData({ selected: this.data.selected === ymd ? "" : ymd });
    if (this.agenda) this.renderCalendar(this.agenda);
  },

  openItem(event) {
    api.open(event.currentTarget.dataset.href);
  },

  planDay(event) {
    const date = event.currentTarget.dataset.ymd || this.data.selected || this.data.today;
    wx.navigateTo({ url: `/pages/plan/plan?date=${date}` });
  },

  goBlocks() {
    wx.navigateTo({ url: "/pages/blocks/blocks" });
  },

  start() {
    api.goOnboard();
  },

  goAccount() {
    wx.navigateTo({ url: "/pages/account/account" });
  },
});
