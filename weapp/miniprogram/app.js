const config = require("./config.js");

App({
  onLaunch() {
    if (!wx.cloud) {
      console.error("基础库版本太低，用不了云开发");
      return;
    }
    wx.cloud.init({ env: config.envId || undefined, traceUser: true });
  },
  globalData: {
    // 群组页把当月数据放这里，日视图直接用，不用再请求一次。
    groupMonth: null,
  },
});
