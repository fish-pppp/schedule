const api = require("../../utils/api.js");

Page({
  data: { loaded: false, groups: [] },

  onShow() {
    this.load();
    api.refreshInboxBadge();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  load() {
    return api
      .call("listGroups")
      .then(({ groups }) => this.setData({ loaded: true, groups }))
      .catch(() => this.setData({ loaded: true }));
  },

  openGroup(event) {
    wx.navigateTo({ url: `/pages/group/group?groupId=${event.currentTarget.dataset.id}` });
  },

  newGroup() {
    wx.navigateTo({ url: "/pages/group-new/group-new" });
  },
});
