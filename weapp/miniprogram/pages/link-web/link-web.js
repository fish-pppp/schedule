// 网站老用户：输入网站的邮箱和密码，把当前微信绑到网站账号上，原来的搭子组、占用和行程都会回来。
const api = require("../../utils/api.js");

Page({
  data: { email: "", password: "", saving: false, error: "" },

  onLoad(options) {
    this.next = options.next ? decodeURIComponent(options.next) : "/pages/home/home";
    if (this.next.indexOf("/pages/onboard/") === 0 || this.next.indexOf("/pages/link-web/") === 0) {
      this.next = "/pages/home/home";
    }
  },

  onEmail(event) {
    this.setData({ email: event.detail.value, error: "" });
  },

  onPassword(event) {
    this.setData({ password: event.detail.value, error: "" });
  },

  save() {
    const email = this.data.email.trim();
    const password = this.data.password;
    if (!email || !password) {
      this.setData({ error: "填上网站的邮箱和密码" });
      return;
    }
    this.setData({ saving: true, error: "" });
    api
      .call("linkWebAccount", { email, password }, { silent: true })
      .then(({ user }) => {
        wx.showToast({ title: `欢迎回来，${user.name}`, icon: "none" });
        setTimeout(() => wx.reLaunch({ url: this.next }), 800);
      })
      .catch((error) => this.setData({ saving: false, password: "", error: error.message }));
  },
});
