// 由 scripts/sync-shared.js 从 shared/ 复制，不要直接改这个文件。
// 可见性规则：谁能看到谁的什么。只在云函数里用来过滤数据，前端拿到的已经是过滤后的结果。
const RSVP_STATUSES = new Set(["going", "maybe", "no"]);

function overlaps(start, end, otherStart, otherEnd) {
  return start < otherEnd && end > otherStart;
}

function isValidRange(start, end) {
  return start < end;
}

/**
 * viewerId 在 contextGroupId 这个组里看 subjectUserId 时能看到什么。
 * 个人占用的标题对所有共同组可见，除非勾了「只显示忙碌」。
 * 行程的标题和地点只在它自己的组里、以及对本人可见；别的组只看到「忙碌」或「可能忙」。
 */
function visibleEntries(input) {
  const viewerInContext = input.viewerGroupIds.includes(input.contextGroupId);
  const isSelf = input.viewerId === input.subjectUserId;
  if (!viewerInContext) return [];
  if (!isSelf && !input.subjectInContextGroup) return [];

  const entries = [];

  for (const block of input.blocks) {
    if (block.userId !== input.subjectUserId) continue;
    if (!isValidRange(block.startAt, block.endAt)) continue;
    const showTitle = isSelf || !block.hideTitle;
    entries.push({
      id: block.id,
      userId: block.userId,
      startAt: block.startAt,
      endAt: block.endAt,
      source: "personal",
      level: showTitle ? "detail" : "busy",
      title: showTitle ? block.title : null,
      place: null,
      status: null,
      groupId: null,
    });
  }

  const rsvpByOuting = new Map();
  for (const rsvp of input.rsvps) {
    if (rsvp.userId !== input.subjectUserId) continue;
    if (!RSVP_STATUSES.has(rsvp.status)) continue;
    rsvpByOuting.set(rsvp.outingId, rsvp);
  }

  for (const outing of input.outings) {
    const rsvp = rsvpByOuting.get(outing.id);
    if (!rsvp || rsvp.status === "no") continue;
    if (!isValidRange(outing.startAt, outing.endAt)) continue;
    const showDetail = isSelf || outing.groupId === input.contextGroupId;
    entries.push({
      id: outing.id,
      userId: input.subjectUserId,
      startAt: outing.startAt,
      endAt: outing.endAt,
      source: "outing",
      level: showDetail ? "detail" : rsvp.status === "maybe" ? "maybe" : "busy",
      title: showDetail ? outing.title : null,
      place: showDetail ? outing.place : null,
      status: rsvp.status,
      groupId: showDetail ? outing.groupId : null,
    });
  }

  entries.sort((a, b) => a.startAt.getTime() - b.startAt.getTime() || a.id.localeCompare(b.id));
  return entries;
}

function availabilityDuring(entries, start, end) {
  if (!isValidRange(start, end)) return "free";
  let maybe = false;
  for (const entry of entries) {
    if (!overlaps(entry.startAt, entry.endAt, start, end)) continue;
    if (entry.level === "maybe" || entry.status === "maybe") {
      maybe = true;
      continue;
    }
    return "busy";
  }
  return maybe ? "maybe" : "free";
}

module.exports = { overlaps, visibleEntries, availabilityDuring };
