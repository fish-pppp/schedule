// 调用云函数 api。出错时弹出提示并抛出异常。
// 没设昵称时，浏览类接口返回空结果（guest: true）；只有用户要操作（建组、加占用等）时才跳到设置昵称页，设置完再回来。

function currentUrl() {
  const pages = getCurrentPages();
  const page = pages[pages.length - 1];
  if (!page) return "/pages/home/home";
  const query = Object.keys(page.options || {})
    .map((key) => `${key}=${encodeURIComponent(page.options[key])}`)
    .join("&");
  return `/${page.route}${query ? `?${query}` : ""}`;
}

let redirecting = false;

function goOnboard() {
  if (redirecting) return;
  redirecting = true;
  const next = encodeURIComponent(currentUrl());
  const url = `/pages/onboard/onboard?next=${next}`;
  const done = () => {
    redirecting = false;
  };
  // 用 navigateTo，用户不想设置可以点返回继续浏览。页面栈满了才用 redirectTo。
  if (getCurrentPages().length < 9) wx.navigateTo({ url, complete: done });
  else wx.redirectTo({ url, complete: done });
}

/**
 * call("groupMonth", { groupId }) → 结果对象。
 * options.silent 为 true 时出错不弹提示（调用方自己处理）。
 */
function call(action, data, options) {
  const silent = Boolean(options && options.silent);
  return wx.cloud
    .callFunction({ name: "api", data: Object.assign({ action }, data || {}) })
    .then(
      (res) => {
        const result = res.result || {};
        if (result.needProfile) {
          goOnboard();
          const error = new Error(result.error);
          error.handled = true;
          throw error;
        }
        if (result.error) {
          if (!silent) wx.showToast({ title: result.error, icon: "none", duration: 2500 });
          const error = new Error(result.error);
          error.handled = true;
          throw error;
        }
        return result;
      },
      (error) => {
        console.error(action, error);
        if (!silent) wx.showToast({ title: "网络不太好，请重试", icon: "none" });
        error.handled = true;
        throw error;
      },
    );
}

/** 刷新收件箱角标。 */
function refreshInboxBadge() {
  return call("inviteCount", {}, { silent: true })
    .then(({ count }) => {
      if (count > 0) wx.setTabBarBadge({ index: 2, text: count > 9 ? "9+" : String(count) });
      else wx.removeTabBarBadge({ index: 2 });
    })
    .catch(() => {});
}

/** 二次确认。返回 Promise<boolean>。 */
function confirm(title, content, confirmText, danger) {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content: content || "",
      confirmText: confirmText || "确定",
      confirmColor: danger ? "#c6453c" : "#1b7a45",
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false),
    });
  });
}

/** 打开站内链接：tab 页用 switchTab，其他用 navigateTo。 */
const TAB_PAGES = ["/pages/home/home", "/pages/groups/groups", "/pages/inbox/inbox"];
function open(url) {
  if (!url) return;
  const path = url.split("?")[0];
  if (TAB_PAGES.includes(path)) wx.switchTab({ url: path });
  else wx.navigateTo({ url });
}

module.exports = { call, refreshInboxBadge, confirm, open, goOnboard, TAB_PAGES };
