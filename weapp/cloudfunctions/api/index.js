// 唯一的云函数入口：前端调用 wx.cloud.callFunction({ name: "api", data: { action, ...参数 } })。
// 用户身份来自微信自动带上的 OPENID，不需要 AppSecret，也不需要自己做登录态。
const { cloud, first } = require("./store.js");
const q = require("./queries.js");
const a = require("./actions.js");
const { linkWebAccount } = require("./legacy.js");

// 不需要先设置昵称就能调用的接口。
const PUBLIC = {
  me: async (_user, _input, openid) => {
    const user = await first("users", { openid });
    return { user: user ? { id: user._id, name: user.name, web: user.src === "web" } : null };
  },
  register: (_user, input, openid) => a.register(openid, input),
  // 网站老用户：用网站的邮箱和密码把当前微信绑到老账号上。
  linkWebAccount: (_user, input, openid) => linkWebAccount(openid, input),
  peekInvite: async (_user, input) => ({ group: await q.findGroupByInvite(String(input.code || "")) }),
};

function notFound(value, message) {
  return value ? value : { error: message };
}

const AUTHED = {
  updateName: a.updateName,

  agenda: (user, input) => q.agenda(user.id, input.month),
  inviteCount: async (user) => ({ count: await q.countOpenInvites(user.id) }),
  inbox: (user) => q.inbox(user.id),
  planTargets: (user) => q.planTargets(user.id),

  listGroups: async (user) => ({ groups: await q.listGroups(user.id) }),
  groupMonth: async (user, input) =>
    notFound(await q.groupMonth(user.id, input.groupId, input.month), "找不到这个搭子组，它可能不存在，或者你还不在里面。"),
  groupOutings: async (user, input) =>
    notFound(await q.groupOutings(user.id, input.groupId), "找不到这个搭子组"),
  groupMembers: async (user, input) => {
    const group = await q.groupAccess(input.groupId, user.id);
    if (!group) return { error: "找不到这个搭子组，它可能不存在，或者你还不在里面。" };
    return { group, members: await q.listGroupMembers(input.groupId), viewerId: user.id };
  },
  createGroup: a.createGroup,
  joinGroup: a.joinGroup,
  leaveGroup: a.leaveGroup,
  renameGroup: a.renameGroup,

  listBlocks: async (user) => ({ blocks: await q.listBlocks(user.id) }),
  getBlock: async (user, input) => notFound(await q.getBlock(user.id, input.id), "找不到这段占用"),
  createBlock: a.createBlock,
  updateBlock: a.updateBlock,
  deleteBlock: a.deleteBlock,

  getOuting: async (user, input) => notFound(await q.getOuting(user.id, input.outingId), "找不到这个行程"),
  checkAvailability: a.checkAvailability,
  createOuting: a.createOuting,
  setRsvp: a.setRsvp,
  updateOuting: a.updateOuting,
  answerInvite: a.answerInvite,
  reviseOutingTime: a.reviseOutingTime,
  deleteOuting: a.deleteOuting,
};

// 没设昵称也能浏览的只读接口：用一个查不到任何数据的访客身份，返回空结果，并带上 guest: true。
// 用户真正要建组、加占用、约行程时才要求设置昵称（审核要求先浏览、后登录）。
const GUEST_OK = new Set(["agenda", "inviteCount", "inbox", "planTargets", "listGroups"]);
const GUEST = { id: "__guest__", name: "", openid: "", guest: true };

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const input = event || {};
  const action = String(input.action || "");
  try {
    if (!OPENID) return { error: "请在微信里打开" };
    if (PUBLIC[action]) return await PUBLIC[action](null, input, OPENID);
    const handler = AUTHED[action];
    if (!handler) return { error: `未知操作 ${action}` };
    const found = await first("users", { openid: OPENID });
    if (!found) {
      if (GUEST_OK.has(action)) return { ...(await handler(GUEST, input)), guest: true };
      return { error: "先设置昵称", needProfile: true };
    }
    const user = { id: found._id, name: found.name, openid: OPENID };
    return await handler(user, input);
  } catch (error) {
    console.error(action, error);
    return { error: "出了点问题，请稍后再试" };
  }
};
