// 朋友分享来的邀请卡片会打开这里：/pages/join/join?code=xxxx
// 还没设置昵称的人可以直接在这页填好再加入。
const api = require("../../utils/api.js");

Page({
  data: { loaded: false, group: null, needName: false, name: "", joining: false, error: "" },

  onLoad(options) {
    this.code = options.code || "";
    Promise.all([api.call("peekInvite", { code: this.code }, { silent: true }), api.call("me", {}, { silent: true })])
      .then(([peek, me]) => {
        this.setData({ loaded: true, group: peek.group, needName: !me.user });
      })
      .catch(() => this.setData({ loaded: true, error: "网络不太好，请稍后重试" }));
  },

  onInput(event) {
    this.setData({ name: event.detail.value, error: "" });
  },

  join() {
    const steps = [];
    if (this.data.needName) {
      const name = this.data.name.trim();
      if (!name) {
        this.setData({ error: "先写一个昵称" });
        return;
      }
      steps.push(() => api.call("register", { name }, { silent: true }));
    }
    steps.push(() => api.call("joinGroup", { code: this.code }, { silent: true }));
    this.setData({ joining: true });
    steps
      .reduce((chain, step) => chain.then(step), Promise.resolve())
      .then(({ id }) => wx.redirectTo({ url: `/pages/group/group?groupId=${id}` }))
      .catch((error) => this.setData({ joining: false, error: error.message }));
  },

  goHome() {
    wx.switchTab({ url: "/pages/home/home" });
  },
});
