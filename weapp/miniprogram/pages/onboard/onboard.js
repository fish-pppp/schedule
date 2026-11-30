// 第一次使用：设置一个昵称。微信身份已经自动带上，不需要注册和密码。
const api = require("../../utils/api.js");

Page({
  data: { name: "", saving: false, error: "" },

  onLoad(options) {
    this.next = options.next ? decodeURIComponent(options.next) : "/pages/home/home";
    if (this.next.indexOf("/pages/onboard/") === 0) this.next = "/pages/home/home";
  },

  openLink() {
    wx.navigateTo({ url: `/pages/link-web/link-web?next=${encodeURIComponent(this.next)}` });
  },

  onInput(event) {
    this.setData({ name: event.detail.value, error: "" });
  },

  save() {
    const name = this.data.name.trim();
    if (!name) {
      this.setData({ error: "先写一个昵称" });
      return;
    }
    this.setData({ saving: true });
    api
      .call("register", { name }, { silent: true })
      .then(() => wx.reLaunch({ url: this.next }))
      .catch((error) => this.setData({ saving: false, error: error.message }));
  },
});
