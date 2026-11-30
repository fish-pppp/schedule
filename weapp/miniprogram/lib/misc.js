// 由 scripts/sync-shared.js 从 shared/ 复制，不要直接改这个文件。
// 搭子组颜色、退出规则、邀请状态、文本校验。

const GROUP_COLORS = ["#c6533a", "#2f6f6a", "#c7862a", "#3d5a80", "#8c4a6f", "#5c7a3a", "#3f6f9a", "#8a5a3b"];
const MEMBER_COLORS = [
  "#c6533a",
  "#1f6f68",
  "#3d5a80",
  "#8a5314",
  "#8c4a6f",
  "#4d6b2f",
  "#2c5f8a",
  "#7a4030",
  "#5c4788",
  "#0e6a72",
];

function groupColor(index) {
  return GROUP_COLORS[index % GROUP_COLORS.length] || GROUP_COLORS[0];
}

function memberColor(index) {
  return MEMBER_COLORS[index % MEMBER_COLORS.length] || MEMBER_COLORS[0];
}

/**
 * 退出搭子组时怎么处理：
 * 不在组里 → missing；只剩自己 → dissolve（解散）；
 * 组长退出且还有人 → 最早加入的人当组长。members 需按加入时间排好。
 */
function planLeave(members, userId) {
  const me = members.find((member) => member.userId === userId);
  if (!me) return { kind: "missing" };
  if (members.length <= 1) return { kind: "dissolve" };
  if (me.role !== "owner") return { kind: "leave", nextOwnerId: null };
  const next = members.find((member) => member.userId !== userId);
  return { kind: "leave", nextOwnerId: next ? next.userId : null };
}

/** 还有人没回复邀请的行程。 */
function pendingOutingIds(rows) {
  const ids = new Set();
  for (const row of rows) {
    if (row.status === "invited") ids.add(row.outingId);
  }
  return ids;
}

function requiredText(value, emptyMessage, max, longMessage) {
  const text = String(value == null ? "" : value).trim();
  if (!text) return { error: emptyMessage };
  if (text.length > max) return { error: longMessage };
  return text;
}

function optionalText(value, max, longMessage) {
  const text = String(value == null ? "" : value).trim();
  if (!text) return null;
  if (text.length > max) return { error: longMessage };
  return text;
}

function isTextError(value) {
  return value !== null && typeof value === "object";
}

module.exports = {
  GROUP_COLORS,
  MEMBER_COLORS,
  groupColor,
  memberColor,
  planLeave,
  pendingOutingIds,
  requiredText,
  optionalText,
  isTextError,
};
