// 收件箱：别人约我（同意 / 不去）、等别人同意、我发出的（可撤回）。
const api = require("../../utils/api.js");
const view = require("../../utils/view.js");

const STATUS_LABEL = { invited: "待同意", going: "已同意", maybe: "可能", no: "不参加" };

function statusLine(people) {
  if (people.length === 0) return "还没有参与的人";
  return people.map((person) => `${person.name} ${STATUS_LABEL[person.status] || person.status}`).join("、");
}

function pack(plan, viewerAnswer, sent) {
  return {
    id: plan.id,
    title: plan.title,
    from: `${sent ? "我发起" : `${plan.creatorName} 约你`} · ${plan.groupName}`,
    line: view.rangeText(plan.startAt, plan.endAt) + (plan.place ? ` · ${plan.place}` : ""),
    status: statusLine(plan.people),
    canAnswer: viewerAnswer || (sent && plan.myStatus === "invited"),
    canWithdraw: sent,
    open: false,
  };
}

Page({
  data: { loaded: false, sections: [] },

  onShow() {
    this.load();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  load() {
    return api
      .call("inbox")
      .then(({ received, waiting, sent }) => {
        const sections = [
          { key: "received", title: "别人约我", items: received.map((plan) => pack(plan, true, false)) },
          { key: "waiting", title: "等别人同意", items: waiting.map((plan) => pack(plan, false, false)) },
          { key: "sent", title: "我发出的", items: sent.map((plan) => pack(plan, false, true)) },
        ].filter((section) => section.items.length > 0);
        this.setData({ loaded: true, sections });
        api.refreshInboxBadge();
      })
      .catch(() => this.setData({ loaded: true }));
  },

  toggle(event) {
    const { section, index } = event.currentTarget.dataset;
    const key = `sections[${section}].items[${index}].open`;
    this.setData({ [key]: !this.data.sections[section].items[index].open });
  },

  accept(event) {
    this.answer(event.currentTarget.dataset.id, true);
  },

  decline(event) {
    this.answer(event.currentTarget.dataset.id, false);
  },

  answer(outingId, accept) {
    api.call("answerInvite", { outingId, accept }).then(() => {
      wx.showToast({ title: accept ? "已同意" : "已回复不去", icon: "success" });
      this.load();
    });
  },

  revise(event) {
    wx.navigateTo({ url: `/pages/outing-edit/outing-edit?outingId=${event.currentTarget.dataset.id}&mode=revise` });
  },

  withdraw(event) {
    const id = event.currentTarget.dataset.id;
    api.confirm("撤回这个邀请？", "行程会被删除，所有人都不会再看到。", "撤回", true).then((ok) => {
      if (!ok) return;
      api.call("deleteOuting", { outingId: id }).then(() => this.load());
    });
  },
});
