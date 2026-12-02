// 约一个行程：选做什么，选时间和一起去的人。改时间时会实时显示每个人有没有空。
const api = require("../../utils/api.js");
const view = require("../../utils/view.js");
const time = require("../../lib/time.js");
const { OUTING_TITLES } = require("../../lib/presets.js");

const STATE_LABEL = { busy: "忙碌", maybe: "可能有空", free: "空闲" };

Page({
  data: {
    loaded: false,
    groupName: "",
    friendName: "",
    pickerInit: null,
    choices: OUTING_TITLES,
    title: "",
    people: [],
    selectedCount: 0,
    invalid: false,
    saving: false,
    error: "",
  },

  onLoad(options) {
    this.groupId = options.groupId;
    const date = time.isYmd(options.date) ? options.date : time.currentShanghaiYmd();
    this.range = view.defaultPicker(date, "14:00", "16:00");
    this.states = {};
    api
      .call("groupMembers", { groupId: this.groupId })
      .then(({ group, members, viewerId }) => {
        this.viewerId = viewerId;
        const friend = options.with ? members.find((member) => member.userId === options.with) : null;
        const selected = new Set([viewerId]);
        if (friend) selected.add(friend.userId);
        this.members = members;
        this.selected = selected;
        wx.setNavigationBarTitle({ title: friend ? `约${friend.name}` : "约一个行程" });
        this.setData({
          loaded: true,
          groupName: group.name,
          friendName: friend ? friend.name : "",
          pickerInit: this.range,
        });
        this.renderPeople();
        this.checkSoon();
      })
      .catch(() => this.setData({ loaded: true }));
  },

  renderPeople() {
    const people = this.members.map((member) => {
      const state = this.states[member.userId];
      return {
        userId: member.userId,
        name: member.userId === this.viewerId ? `${member.name}（我）` : member.name,
        checked: this.selected.has(member.userId),
        state: state || "",
        stateLabel: state ? STATE_LABEL[state] : "",
      };
    });
    this.setData({
      people,
      selectedCount: this.selected.size,
      asksOthers: [...this.selected].some((id) => id !== this.viewerId),
      invalid: view.rangeInvalid(this.range),
    });
  },

  onRange(event) {
    this.range = event.detail;
    this.setData({ invalid: view.rangeInvalid(this.range) });
    this.checkSoon();
  },

  checkSoon() {
    clearTimeout(this.timer);
    if (view.rangeInvalid(this.range)) return;
    this.timer = setTimeout(() => {
      const token = (this.token || 0) + 1;
      this.token = token;
      api
        .call("checkAvailability", Object.assign({ groupId: this.groupId }, view.rangeInput(this.range)), { silent: true })
        .then(({ people }) => {
          if (token !== this.token) return;
          this.states = {};
          for (const person of people) this.states[person.userId] = person.state;
          this.renderPeople();
        })
        .catch(() => {});
    }, 300);
  },

  onUnload() {
    clearTimeout(this.timer);
  },

  toggle(event) {
    const id = event.currentTarget.dataset.id;
    if (this.selected.has(id)) this.selected.delete(id);
    else this.selected.add(id);
    this.renderPeople();
  },

  onTitle(event) {
    this.setData({ title: event.currentTarget.dataset.value, error: "" });
  },

  submit() {
    if (!this.data.title) {
      this.setData({ error: "先选去做什么" });
      return;
    }
    if (this.selected.size === 0) {
      this.setData({ error: "先勾选一起去的人" });
      return;
    }
    this.setData({ saving: true, error: "" });
    const input = Object.assign(
      {
        groupId: this.groupId,
        title: this.data.title,
        participants: [...this.selected],
      },
      view.rangeInput(this.range),
    );
    api
      .call("createOuting", input, { silent: true })
      .then(({ asksOthers }) => {
        if (asksOthers) {
          wx.showToast({ title: "邀请已发出", icon: "success" });
          setTimeout(() => wx.switchTab({ url: "/pages/inbox/inbox" }), 600);
        } else {
          wx.showToast({ title: "已加到日历", icon: "success" });
          setTimeout(() => wx.navigateBack(), 600);
        }
      })
      .catch((error) => this.setData({ saving: false, error: error.message }));
  },
});
