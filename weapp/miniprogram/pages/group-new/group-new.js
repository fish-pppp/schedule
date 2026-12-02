// 新建搭子组，或者 ?groupId=x&name=y 时修改组名。组名只能从预设里选。
const api = require("../../utils/api.js");
const { GROUP_NAMES, choicesWith } = require("../../lib/presets.js");

/** 「羽毛球搭子 2」这样带编号的名字，对应的预设是「羽毛球搭子」。 */
function baseOf(name) {
  const match = /^(.*) \d+$/.exec(name || "");
  return match && GROUP_NAMES.includes(match[1]) ? match[1] : name || "";
}

Page({
  data: { renaming: false, choices: GROUP_NAMES, name: "", saving: false, error: "" },

  onLoad(options) {
    this.groupId = options.groupId || "";
    if (!this.groupId) return;
    const current = baseOf(decodeURIComponent(options.name || ""));
    wx.setNavigationBarTitle({ title: "修改组名" });
    this.original = current;
    this.setData({ renaming: true, choices: choicesWith(GROUP_NAMES, current), name: current });
  },

  pick(event) {
    this.setData({ name: event.currentTarget.dataset.value, error: "" });
  },

  save() {
    const name = this.data.name;
    if (!name) {
      this.setData({ error: "先选一个组名" });
      return;
    }
    this.setData({ saving: true });
    if (this.groupId) {
      if (name === this.original) {
        wx.navigateBack();
        return;
      }
      api
        .call("renameGroup", { groupId: this.groupId, name }, { silent: true })
        .then(() => wx.navigateBack())
        .catch((error) => this.setData({ saving: false, error: error.message }));
      return;
    }
    api
      .call("createGroup", { name }, { silent: true })
      .then(({ id }) => wx.redirectTo({ url: `/pages/group/group?groupId=${id}` }))
      .catch((error) => this.setData({ saving: false, error: error.message }));
  },
});
