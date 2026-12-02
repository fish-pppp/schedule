// 两种用法：
//   ?outingId=x            修改行程（发起人或组长），可以改做什么、时间
//   ?outingId=x&mode=revise 在收件箱里提议新时间：其他人要重新同意
const api = require("../../utils/api.js");
const view = require("../../utils/view.js");
const { OUTING_TITLES, choicesWith } = require("../../lib/presets.js");

Page({
  data: { loaded: false, revise: false, choices: OUTING_TITLES, title: "", pickerInit: null, invalid: false, saving: false, error: "" },

  onLoad(options) {
    this.outingId = options.outingId;
    const revise = options.mode === "revise";
    wx.setNavigationBarTitle({ title: revise ? "改时间" : "修改行程" });
    api
      .call("getOuting", { outingId: this.outingId })
      .then((outing) => {
        if (!revise && !outing.canEdit) {
          wx.showToast({ title: "只有发起人或组长能改这个行程", icon: "none" });
          setTimeout(() => wx.navigateBack(), 1200);
          return;
        }
        this.range = view.pickerValue(outing.startAt, outing.endAt);
        this.setData({
          loaded: true,
          revise,
          groupName: outing.groupName,
          choices: choicesWith(OUTING_TITLES, outing.title),
          title: outing.title,
          pickerInit: this.range,
        });
      })
      .catch(() => this.setData({ loaded: true }));
  },

  onRange(event) {
    this.range = event.detail;
    this.setData({ invalid: view.rangeInvalid(this.range) });
  },

  onTitle(event) {
    this.setData({ title: event.currentTarget.dataset.value, error: "" });
  },

  save() {
    const revise = this.data.revise;
    const input = Object.assign({ outingId: this.outingId }, view.rangeInput(this.range));
    if (!revise) {
      input.title = this.data.title;
    }
    this.setData({ saving: true, error: "" });
    api
      .call(revise ? "reviseOutingTime" : "updateOuting", input, { silent: true })
      .then(() => {
        wx.showToast({ title: revise ? "已发出新时间" : "已保存", icon: "success" });
        setTimeout(() => wx.navigateBack(), 600);
      })
      .catch((error) => this.setData({ saving: false, error: error.message }));
  },
});
