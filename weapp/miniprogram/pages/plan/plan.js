// 约一下：约一整组，或只约一个已经同组的人。
const api = require("../../utils/api.js");
const time = require("../../lib/time.js");

Page({
  data: { loaded: false, groups: [], friends: [] },

  onLoad(options) {
    this.date = time.isYmd(options.date) ? options.date : time.currentShanghaiYmd();
    api
      .call("planTargets")
      .then(({ groups, friends }) => this.setData({ loaded: true, groups, friends }))
      .catch(() => this.setData({ loaded: true }));
  },

  go(groupId, friendId) {
    const extra = friendId ? `&with=${friendId}` : "";
    wx.navigateTo({ url: `/pages/outing-new/outing-new?groupId=${groupId}&date=${this.date}${extra}` });
  },

  pickGroup(event) {
    this.go(event.currentTarget.dataset.id);
  },

  pickFriend(event) {
    const friend = this.data.friends.find((person) => person.userId === event.currentTarget.dataset.id);
    if (!friend) return;
    const shared = this.data.groups.filter((group) => friend.groupIds.includes(group.id));
    if (shared.length === 1) {
      this.go(shared[0].id, friend.userId);
      return;
    }
    wx.showActionSheet({
      alertText: `记在哪个搭子组？别的组只能看到忙碌。`,
      itemList: shared.slice(0, 6).map((group) => group.name),
      success: (res) => this.go(shared[res.tapIndex].id, friend.userId),
    });
  },

  newGroup() {
    wx.navigateTo({ url: "/pages/group-new/group-new" });
  },
});
