// 组里的后续行程：每个行程可以选参加 / 可能 / 不去；发起人和组长可以修改、删除。
const api = require("../../utils/api.js");
const view = require("../../utils/view.js");

const CHOICES = [
  { value: "going", label: "参加" },
  { value: "maybe", label: "可能" },
  { value: "no", label: "不去" },
];

function summaryLine(plan, members) {
  const named = (status, label) => {
    const names = plan.responses.filter((r) => r.status === status).map((r) => r.name);
    return names.length ? `${label} ${names.join("、")}` : null;
  };
  const responded = new Set(plan.responses.map((r) => r.userId));
  const pending = members.filter((m) => !responded.has(m.userId)).map((m) => m.name);
  const parts = [named("going", "参加"), named("maybe", "可能"), named("no", "不去")].filter(Boolean);
  if (pending.length) parts.push(`未回 ${pending.join("、")}`);
  return parts.join(" · ");
}

Page({
  data: { loaded: false, outings: [], choices: CHOICES, missing: "" },

  onLoad(options) {
    this.groupId = options.groupId;
  },

  onShow() {
    this.load();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  load() {
    return api
      .call("groupOutings", { groupId: this.groupId }, { silent: true })
      .then((result) => {
        wx.setNavigationBarTitle({ title: `${result.group.name} · 后续行程` });
        const owner = result.group.role === "owner";
        const outings = result.outings.map((plan) => {
          const mine = plan.responses.find((r) => r.userId === result.viewerId);
          return {
            id: plan.id,
            title: plan.title,
            line: view.rangeText(plan.startAt, plan.endAt) + (plan.place ? ` · ${plan.place}` : ""),
            summary: summaryLine(plan, result.members),
            myStatus: mine ? mine.status : "",
            canEdit: owner || plan.createdBy === result.viewerId,
          };
        });
        this.setData({ loaded: true, outings });
      })
      .catch((error) => this.setData({ loaded: true, missing: error.message }));
  },

  rsvp(event) {
    const { id, status } = event.currentTarget.dataset;
    const outings = this.data.outings.map((plan) => (plan.id === id ? Object.assign({}, plan, { myStatus: status }) : plan));
    this.setData({ outings });
    api
      .call("setRsvp", { outingId: id, status })
      .then(() => this.load())
      .catch(() => this.load());
  },

  edit(event) {
    wx.navigateTo({ url: `/pages/outing-edit/outing-edit?outingId=${event.currentTarget.dataset.id}` });
  },

  remove(event) {
    const id = event.currentTarget.dataset.id;
    api.confirm("删除这个行程？", "所有人的参加记录都会一起删除。", "删除", true).then((ok) => {
      if (!ok) return;
      api.call("deleteOuting", { outingId: id }).then(() => this.load());
    });
  },
});
