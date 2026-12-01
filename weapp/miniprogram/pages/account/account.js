const api = require("../../utils/api.js");

Page({
  data: { name: "", saved: "", saving: false, linked: true },

  onLoad() {
    api.call("me").then(({ user }) => {
      if (!user) {
        wx.redirectTo({ url: "/pages/onboard/onboard?next=%2Fpages%2Fhome%2Fhome" });
        return;
      }
      this.setData({ name: user.name, saved: user.name, linked: Boolean(user.web) });
    });
  },

  openLink() {
    wx.navigateTo({ url: "/pages/link-web/link-web?next=%2Fpages%2Fhome%2Fhome" });
  },

  onInput(event) {
    this.setData({ name: event.detail.value });
  },

  save() {
    const name = this.data.name.trim();
    if (!name || name === this.data.saved) return;
    this.setData({ saving: true });
    api
      .call("updateName", { name })
      .then(({ user }) => {
        this.setData({ saving: false, name: user.name, saved: user.name });
        wx.showToast({ title: "已保存", icon: "success" });
      })
      .catch(() => this.setData({ saving: false }));
  },
});
