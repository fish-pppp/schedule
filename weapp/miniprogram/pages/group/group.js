const api = require("../../utils/api.js");
const view = require("../../utils/view.js");
const time = require("../../lib/time.js");
const { memberColor } = require("../../lib/misc.js");

function shortLabel(title, uncertain) {
  const text = (title && title.trim()) || (uncertain ? "可能" : "忙");
  const chars = Array.from(text);
  return chars.length > 5 ? `${chars.slice(0, 5).join("")}…` : text;
}

function marksFor(ymd, members) {
  const bounds = dayBoundsMs(ymd);
  const marks = [];
  for (const member of members) {
    const hits = member.entries.filter((entry) => entry.startAt < bounds.end && entry.endAt > bounds.start);
    if (hits.length === 0) continue;
    const uncertain = hits.every((entry) => entry.level === "maybe" || entry.status === "maybe");
    const titled = hits.find((entry) => entry.title && entry.title.trim());
    marks.push({
      userId: member.userId,
      color: member.color,
      uncertain,
      label: shortLabel(titled ? titled.title : "", uncertain),
    });
  }
  return marks;
}

function dayBoundsMs(ymd) {
  const bounds = time.dayBounds(ymd);
  return { start: bounds.start.getTime(), end: bounds.end.getTime() };
}

Page({
  data: {
    loaded: false,
    missing: "",
    group: null,
    month: "",
    monthTitle: "",
    members: [],
    weeks: [],
    weekdays: view.WEEKDAYS,
    outingCount: 0,
    viewerId: "",
  },

  onLoad(options) {
    this.groupId = options.groupId;
    this.month = options.month || "";
  },

  onShow() {
    this.load();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  load() {
    return api
      .call("groupMonth", { groupId: this.groupId, month: this.month }, { silent: true })
      .then((result) => {
        const members = result.members.map((member, index) =>
          Object.assign({}, member, { color: memberColor(index), isMe: member.userId === result.viewerId }),
        );
        const cells = result.days.map((ymd) => {
          const cell = view.baseCell(ymd, result.month, result.today, "");
          const marks = marksFor(ymd, members);
          cell.marks = marks.slice(0, 3);
          cell.more = Math.max(0, marks.length - 3);
          return cell;
        });
        this.month = result.month;
        getApp().globalData.groupMonth = {
          groupId: this.groupId,
          month: result.month,
          viewerId: result.viewerId,
          members,
        };
        wx.setNavigationBarTitle({ title: result.group.name });
        this.setData({
          loaded: true,
          group: result.group,
          month: result.month,
          monthTitle: time.formatMonthTitle(result.month),
          isThisMonth: result.month === time.monthKeyOf(result.today),
          members,
          weeks: view.chunkWeeks(cells),
          outingCount: result.outingCount,
          viewerId: result.viewerId,
        });
      })
      .catch((error) => this.setData({ loaded: true, missing: error.message }));
  },

  prevMonth() {
    this.month = time.addMonths(this.month, -1);
    this.load();
  },

  nextMonth() {
    this.month = time.addMonths(this.month, 1);
    this.load();
  },

  thisMonth() {
    this.month = "";
    this.load();
  },

  openDay(event) {
    const day = event.currentTarget.dataset.ymd;
    wx.navigateTo({ url: `/pages/day/day?groupId=${this.groupId}&day=${day}` });
  },

  openOutings() {
    wx.navigateTo({ url: `/pages/outings/outings?groupId=${this.groupId}` });
  },

  newOuting() {
    wx.navigateTo({ url: `/pages/outing-new/outing-new?groupId=${this.groupId}` });
  },

  addBlock() {
    wx.navigateTo({ url: "/pages/block-edit/block-edit" });
  },

  rename() {
    const group = this.data.group;
    wx.showModal({
      title: "修改组名",
      editable: true,
      placeholderText: "组名",
      content: group.name,
      success: (res) => {
        if (!res.confirm) return;
        const name = (res.content || "").trim();
        if (!name || name === group.name) return;
        api.call("renameGroup", { groupId: this.groupId, name }).then(() => this.load());
      },
    });
  },

  leave() {
    const sole = this.data.members.length <= 1;
    const name = this.data.group.name;
    const content = sole
      ? "组里只剩你一个人，退出会解散这个组，组里的行程也会删除。"
      : "退出后不再看到这个组，你在组里行程上的参加和邀请也会取消。个人占用不受影响。";
    api.confirm(sole ? `解散「${name}」？` : `退出「${name}」？`, content, sole ? "解散" : "退出", true).then((ok) => {
      if (!ok) return;
      api.call("leaveGroup", { groupId: this.groupId }).then(() => {
        wx.showToast({ title: sole ? "已解散" : "已退出", icon: "success" });
        setTimeout(() => wx.switchTab({ url: "/pages/groups/groups" }), 600);
      });
    });
  },

  onShareAppMessage() {
    const group = this.data.group;
    if (!group) return { title: "搭子日程", path: "/pages/home/home" };
    return {
      title: `来加入「${group.name}」，一起约时间`,
      path: `/pages/join/join?code=${group.inviteCode}`,
    };
  },
});
