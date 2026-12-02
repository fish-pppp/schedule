// 添加或修改一段个人占用。?id=x 时是修改。
const api = require("../../utils/api.js");
const view = require("../../utils/view.js");
const time = require("../../lib/time.js");
const { BLOCK_TITLES, choicesWith } = require("../../lib/presets.js");

Page({
  data: { loaded: false, editing: false, choices: BLOCK_TITLES, title: "", hideTitle: false, pickerInit: null, invalid: false, saving: false, error: "" },

  onLoad(options) {
    this.id = options.id || "";
    if (!this.id) {
      const day = time.isYmd(options.date) ? options.date : time.currentShanghaiYmd();
      this.range = view.defaultPicker(day, "19:00", "22:00");
      this.setData({ loaded: true, pickerInit: this.range });
      return;
    }
    wx.setNavigationBarTitle({ title: "修改占用" });
    api
      .call("getBlock", { id: this.id })
      .then((block) => {
        this.range = view.pickerValue(block.startAt, block.endAt);
        this.setData({ loaded: true, editing: true, choices: choicesWith(BLOCK_TITLES, block.title), title: block.title, hideTitle: block.hideTitle, pickerInit: this.range });
      })
      .catch(() => this.setData({ loaded: true }));
  },

  onTitle(event) {
    this.setData({ title: event.currentTarget.dataset.value, error: "" });
  },

  onHide(event) {
    this.setData({ hideTitle: event.detail.value });
  },

  onRange(event) {
    this.range = event.detail;
    this.setData({ invalid: view.rangeInvalid(this.range) });
  },

  save() {
    if (!this.data.title) {
      this.setData({ error: "先选被什么事占用了" });
      return;
    }
    const input = Object.assign({ title: this.data.title, hideTitle: this.data.hideTitle }, view.rangeInput(this.range));
    if (this.id) input.id = this.id;
    this.setData({ saving: true, error: "" });
    api
      .call(this.id ? "updateBlock" : "createBlock", input, { silent: true })
      .then(() => {
        wx.showToast({ title: "已保存", icon: "success" });
        setTimeout(() => wx.navigateBack(), 600);
      })
      .catch((error) => this.setData({ saving: false, error: error.message }));
  },

  remove() {
    api.confirm("删除这段占用？", "", "删除", true).then((ok) => {
      if (!ok) return;
      api.call("deleteBlock", { id: this.id }).then(() => wx.navigateBack());
    });
  },
});
