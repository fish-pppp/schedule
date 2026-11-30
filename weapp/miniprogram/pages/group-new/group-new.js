const api = require("../../utils/api.js");

Page({
  data: { name: "", saving: false, error: "" },

  onInput(event) {
    this.setData({ name: event.detail.value, error: "" });
  },

  save() {
    const name = this.data.name.trim();
    if (!name) {
      this.setData({ error: "先写一个组名" });
      return;
    }
    this.setData({ saving: true });
    api
      .call("createGroup", { name }, { silent: true })
      .then(({ id }) => wx.redirectTo({ url: `/pages/group/group?groupId=${id}` }))
      .catch((error) => this.setData({ saving: false, error: error.message }));
  },
});
