// 组里某一天的竖向时间表：每个人什么时候忙，同一时间段的人并排显示。
const api = require("../../utils/api.js");
const view = require("../../utils/view.js");
const time = require("../../lib/time.js");
const { buildDayColumns } = require("../../lib/day-columns.js");
const { memberColor } = require("../../lib/misc.js");

const HOUR_PX = 48;
const TRACK = 24 * HOUR_PX;

function layout(day, members) {
  const columns = buildDayColumns(
    day,
    members.map((member) => ({
      userId: member.userId,
      name: member.name,
      color: member.color,
      entries: member.entries.map((entry) => ({
        level: entry.level,
        title: entry.title,
        place: entry.place,
        status: entry.status,
        startAt: new Date(entry.startAt),
        endAt: new Date(entry.endAt),
      })),
    })),
  );
  const busy = new Set();
  const blocks = columns.map((column, index) => {
    const height = (column.endRatio - column.startRatio) * TRACK;
    column.people.forEach((person) => busy.add(person.userId));
    return {
      key: `${index}-${column.startRatio}`,
      top: column.startRatio * TRACK,
      height,
      tall: height >= 64,
      medium: height >= 30,
      people: column.people,
    };
  });
  const free = members.filter((member) => !busy.has(member.userId));
  return { blocks, free };
}

Page({
  data: {
    day: "",
    title: "",
    holidayPhrase: "",
    holidayOff: false,
    members: [],
    blocks: [],
    free: [],
    hours: Array.from({ length: 25 }, (_, hour) => ({ hour, label: `${String(hour).padStart(2, "0")}:00`, top: hour * HOUR_PX })),
    track: TRACK,
    loaded: false,
  },

  onLoad(options) {
    this.groupId = options.groupId;
    const day = time.isYmd(options.day) ? options.day : time.currentShanghaiYmd();
    this.setData(Object.assign({ day, title: time.formatDay(day) }, view.holidayInfo(day)));
    const cache = getApp().globalData.groupMonth;
    if (cache && cache.groupId === this.groupId && cache.month === time.monthKeyOf(day)) {
      this.render(cache.members);
    } else {
      api
        .call("groupMonth", { groupId: this.groupId, month: time.monthKeyOf(day) })
        .then((result) => {
          const members = result.members.map((member, index) =>
            Object.assign({}, member, { color: memberColor(index), isMe: member.userId === result.viewerId }),
          );
          this.render(members);
        })
        .catch(() => this.setData({ loaded: true }));
    }
  },

  render(members) {
    const { blocks, free } = layout(this.data.day, members);
    this.setData({ loaded: true, members, blocks, free }, () => {
      if (blocks.length > 0) wx.pageScrollTo({ scrollTop: Math.max(0, blocks[0].top), duration: 0 });
    });
  },

  plan() {
    wx.navigateTo({ url: `/pages/outing-new/outing-new?groupId=${this.groupId}&date=${this.data.day}` });
  },
});
