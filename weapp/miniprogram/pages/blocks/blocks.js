const api = require("../../utils/api.js");
const view = require("../../utils/view.js");

Page({
  data: { loaded: false, blocks: [] },

  onShow() {
    api
      .call("listBlocks")
      .then(({ blocks }) =>
        this.setData({
          loaded: true,
          blocks: blocks.map((block) => ({
            id: block.id,
            title: block.title,
            line: `${view.rangeText(block.startAt, block.endAt)} · ${block.hideTitle ? "只显示忙碌" : "同组可见标题"}`,
          })),
        }),
      )
      .catch(() => this.setData({ loaded: true }));
  },

  open(event) {
    wx.navigateTo({ url: `/pages/block-edit/block-edit?id=${event.currentTarget.dataset.id}` });
  },

  add() {
    wx.navigateTo({ url: "/pages/block-edit/block-edit" });
  },
});
