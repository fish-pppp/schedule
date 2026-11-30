// 写入类接口。对应原网站的 src/server/*-actions.ts。
// 出错时返回 { error: "给用户看的话" }，成功时返回数据对象。
const crypto = require("node:crypto");
const { cloud, _, col, all, getDoc, first, add, put, patch, remove, removeWhere, updateWhere, membershipId, rsvpId } =
  require("./store.js");
const q = require("./queries.js");
const { groupColor, planLeave, requiredText, optionalText, isTextError } = require("./lib/misc.js");
const { parseRange } = require("./lib/time.js");

const INVITE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

function createInviteCode() {
  const bytes = crypto.randomBytes(8);
  let code = "";
  for (const byte of bytes) code += INVITE_ALPHABET[byte % INVITE_ALPHABET.length];
  return code;
}

function rangeFrom(input) {
  return parseRange({
    startDate: String(input.startDate || ""),
    startTime: String(input.startTime || ""),
    endDate: String(input.endDate || ""),
    endTime: String(input.endTime || ""),
  });
}

/**
 * 微信内容安全检测。用户自己写的文字（昵称、组名、标题、地点）都过一遍，审核要求有这一步。
 * 接口本身出错时放行并记日志，免得微信那边抖动导致整个功能用不了。
 */
async function safeText(openid, texts) {
  for (const content of texts) {
    if (!content) continue;
    try {
      const result = await cloud.openapi.security.msgSecCheck({ openid, scene: 2, version: 2, content });
      const suggest = result && result.result ? result.result.suggest : "pass";
      if (suggest && suggest !== "pass") return { error: "内容可能不合规，换个说法试试" };
    } catch (error) {
      console.warn("msgSecCheck failed", error && (error.errCode || error.message));
    }
  }
  return null;
}

// ---------- 账号 ----------

async function register(openid, input) {
  const name = requiredText(input.name, "先写一个昵称", 20, "昵称最多 20 个字");
  if (isTextError(name)) return name;
  const blocked = await safeText(openid, [name]);
  if (blocked) return blocked;
  const existing = await first("users", { openid });
  if (existing) {
    await patch("users", existing._id, { name });
    return { user: { id: existing._id, name } };
  }
  const id = await add("users", { openid, name, createdAt: new Date() });
  return { user: { id, name } };
}

async function updateName(user, input) {
  return register(user.openid, input);
}

// ---------- 搭子组 ----------

async function createGroup(user, input) {
  const name = requiredText(input.name, "先写一个组名", 40, "组名最多 40 个字");
  if (isTextError(name)) return name;
  const blocked = await safeText(user.openid, [name]);
  if (blocked) return blocked;

  const { total } = await col("memberships").where({ userId: user.id }).count();
  let inviteCode = createInviteCode();
  for (let attempt = 0; attempt < 5 && (await q.findGroupByInvite(inviteCode)); attempt += 1) {
    inviteCode = createInviteCode();
  }
  const now = new Date();
  const id = await add("groups", { name, inviteCode, color: groupColor(total), createdBy: user.id, createdAt: now });
  await put("memberships", membershipId(id, user.id), { userId: user.id, groupId: id, role: "owner", createdAt: now });
  return { id };
}

async function joinGroup(user, input) {
  const group = await q.findGroupByInvite(String(input.code || "").trim());
  if (!group) return { error: "这个邀请链接失效了" };
  const existing = await getDoc("memberships", membershipId(group.id, user.id));
  if (!existing) {
    await put("memberships", membershipId(group.id, user.id), {
      userId: user.id,
      groupId: group.id,
      role: "member",
      createdAt: new Date(),
    });
  }
  return { id: group.id };
}

async function deleteOutingsOfGroup(groupId) {
  const outings = await all(col("outings").where({ groupId }));
  for (const row of outings) {
    await removeWhere("rsvps", { outingId: row._id });
    await remove("outings", row._id);
  }
}

async function leaveGroup(user, input) {
  const groupId = String(input.groupId || "");
  const members = (await all(col("memberships").where({ groupId }))).sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  );
  const plan = planLeave(
    members.map((row) => ({ userId: row.userId, role: row.role })),
    user.id,
  );
  if (plan.kind === "missing") return { error: "你不在这个组里" };
  if (plan.kind === "dissolve") {
    await deleteOutingsOfGroup(groupId);
    await removeWhere("memberships", { groupId });
    await remove("groups", groupId);
    return { dissolved: true };
  }
  // 取消自己在这个组行程上的参加、可能参加和邀请。
  await removeWhere("rsvps", { groupId, userId: user.id });
  await remove("memberships", membershipId(groupId, user.id));
  if (plan.nextOwnerId) {
    await patch("memberships", membershipId(groupId, plan.nextOwnerId), { role: "owner" });
  }
  return { dissolved: false };
}

async function renameGroup(user, input) {
  const groupId = String(input.groupId || "");
  const name = requiredText(input.name, "先写一个组名", 40, "组名最多 40 个字");
  if (isTextError(name)) return name;
  const access = await q.groupAccess(groupId, user.id);
  if (!access) return { error: "你不在这个组里" };
  if (access.name === name) return { name };
  const blocked = await safeText(user.openid, [name]);
  if (blocked) return blocked;
  await patch("groups", groupId, { name });
  return { name };
}

// ---------- 个人占用 ----------

async function blockFields(user, input) {
  const title = requiredText(input.title, "先写被什么事占用了", 80, "标题最多 80 个字");
  if (isTextError(title)) return title;
  const range = rangeFrom(input);
  if (range.error) return range;
  const blocked = await safeText(user.openid, [title]);
  if (blocked) return blocked;
  return { title, startAt: range.start, endAt: range.end, hideTitle: Boolean(input.hideTitle) };
}

async function createBlock(user, input) {
  const fields = await blockFields(user, input);
  if (fields.error) return fields;
  const id = await add("blocks", { ...fields, userId: user.id, createdAt: new Date() });
  return { id };
}

async function updateBlock(user, input) {
  const existing = await getDoc("blocks", String(input.id || ""));
  if (!existing || existing.userId !== user.id) return { error: "找不到这段占用" };
  const fields = await blockFields(user, input);
  if (fields.error) return fields;
  await patch("blocks", existing._id, fields);
  return { id: existing._id };
}

async function deleteBlock(user, input) {
  const existing = await getDoc("blocks", String(input.id || ""));
  if (existing && existing.userId === user.id) await remove("blocks", existing._id);
  return {};
}

// ---------- 行程 ----------

async function checkAvailability(user, input) {
  const groupId = String(input.groupId || "");
  const access = await q.groupAccess(groupId, user.id);
  if (!access) return { error: "你不在这个搭子组里" };
  const range = rangeFrom(input);
  if (range.error) return range;
  return { people: await q.previewAvailability(user.id, groupId, range.start, range.end) };
}

async function outingText(user, input) {
  const title = requiredText(input.title, "先写行程叫什么", 80, "标题最多 80 个字");
  if (isTextError(title)) return title;
  const place = optionalText(input.place, 120, "地点最多 120 个字");
  if (isTextError(place)) return place;
  const blocked = await safeText(user.openid, [title, place]);
  if (blocked) return blocked;
  return { title, place };
}

async function createOuting(user, input) {
  const groupId = String(input.groupId || "");
  const access = await q.groupAccess(groupId, user.id);
  if (!access) return { error: "你不在这个搭子组里" };
  const range = rangeFrom(input);
  if (range.error) return range;
  const requested = [...new Set((Array.isArray(input.participants) ? input.participants : []).map(String))].filter(
    Boolean,
  );
  if (requested.length === 0) return { error: "先勾选一起去的人" };
  const members = await q.listGroupMembers(groupId);
  const memberIds = new Set(members.map((member) => member.userId));
  if (requested.some((id) => !memberIds.has(id))) return { error: "有人不是这个搭子组的" };
  const text = await outingText(user, input);
  if (text.error) return text;

  const now = new Date();
  const outingId = await add("outings", {
    groupId,
    title: text.title,
    place: text.place,
    startAt: range.start,
    endAt: range.end,
    createdBy: user.id,
    createdAt: now,
  });
  for (const userId of requested) {
    await put("rsvps", rsvpId(outingId, userId), {
      outingId,
      groupId,
      userId,
      status: userId === user.id ? "going" : "invited",
      startAt: range.start,
      endAt: range.end,
      updatedAt: now,
    });
  }
  return { id: outingId, asksOthers: requested.some((id) => id !== user.id) };
}

async function loadOutingFor(user, outingId) {
  const outing = await getDoc("outings", String(outingId || ""));
  if (!outing) return { error: "找不到这个行程" };
  const access = await q.groupAccess(outing.groupId, user.id);
  if (!access) return { error: "你不在这个搭子组里" };
  return { outing, access };
}

async function setRsvp(user, input) {
  const status = String(input.status || "");
  if (status !== "going" && status !== "maybe" && status !== "no") return { error: "选项不对" };
  const found = await loadOutingFor(user, input.outingId);
  if (found.error) return found;
  const { outing } = found;
  await put("rsvps", rsvpId(outing._id, user.id), {
    outingId: outing._id,
    groupId: outing.groupId,
    userId: user.id,
    status,
    startAt: outing.startAt,
    endAt: outing.endAt,
    updatedAt: new Date(),
  });
  return {};
}

async function updateOuting(user, input) {
  const found = await loadOutingFor(user, input.outingId);
  if (found.error) return found;
  const { outing, access } = found;
  if (access.role !== "owner" && outing.createdBy !== user.id) return { error: "只有发起人或组长能改这个行程" };
  const range = rangeFrom(input);
  if (range.error) return range;
  const text = await outingText(user, input);
  if (text.error) return text;
  await patch("outings", outing._id, { title: text.title, place: text.place, startAt: range.start, endAt: range.end });
  await updateWhere("rsvps", { outingId: outing._id }, { startAt: range.start, endAt: range.end });
  return { groupId: outing.groupId };
}

async function answerInvite(user, input) {
  const found = await loadOutingFor(user, input.outingId);
  if (found.error) return found;
  const mine = await getDoc("rsvps", rsvpId(found.outing._id, user.id));
  if (!mine || mine.status !== "invited") return { error: "这个邀请已经处理过了" };
  await patch("rsvps", mine._id, { status: input.accept ? "going" : "no", updatedAt: new Date() });
  return {};
}

/** 改时间：所有其他人重新变成「待同意」，自己算参加。 */
async function reviseOutingTime(user, input) {
  const found = await loadOutingFor(user, input.outingId);
  if (found.error) return found;
  const { outing } = found;
  const mine = await getDoc("rsvps", rsvpId(outing._id, user.id));
  if (!mine && outing.createdBy !== user.id) return { error: "这不是给你的行程" };
  const range = rangeFrom(input);
  if (range.error) return range;
  const now = new Date();
  await patch("outings", outing._id, { startAt: range.start, endAt: range.end });
  await updateWhere("rsvps", { outingId: outing._id }, { startAt: range.start, endAt: range.end });
  await updateWhere(
    "rsvps",
    { outingId: outing._id, userId: _.neq(user.id) },
    { status: "invited", updatedAt: now },
  );
  await put("rsvps", rsvpId(outing._id, user.id), {
    outingId: outing._id,
    groupId: outing.groupId,
    userId: user.id,
    status: "going",
    startAt: range.start,
    endAt: range.end,
    updatedAt: now,
  });
  return {};
}

async function deleteOuting(user, input) {
  const found = await loadOutingFor(user, input.outingId);
  if (found.error) return found;
  const { outing, access } = found;
  if (access.role !== "owner" && outing.createdBy !== user.id) return { error: "只有发起人或组长能删这个行程" };
  await removeWhere("rsvps", { outingId: outing._id });
  await remove("outings", outing._id);
  return {};
}

module.exports = {
  register,
  updateName,
  createGroup,
  joinGroup,
  leaveGroup,
  renameGroup,
  createBlock,
  updateBlock,
  deleteBlock,
  checkAvailability,
  createOuting,
  setRsvp,
  updateOuting,
  answerInvite,
  reviseOutingTime,
  deleteOuting,
};
