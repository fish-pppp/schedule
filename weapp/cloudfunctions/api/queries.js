// 读取类接口。对应原网站的 src/server/queries.ts。
// 返回给前端的时间一律是毫秒数，避免 Date 在传输中变成字符串后不好处理。
const { _, col, all, whereIn, getDoc, membershipId } = require("./store.js");
const { visibleEntries, availabilityDuring } = require("./lib/visibility.js");
const { pendingOutingIds } = require("./lib/misc.js");
const { buildAgenda, AGENDA_HORIZON_DAYS } = require("./lib/agenda.js");
const {
  addDays,
  currentShanghaiYmd,
  dayBounds,
  isMonthKey,
  monthGrid,
  monthKeyOf,
  shanghaiYmd,
} = require("./lib/time.js");

const ms = (date) => (date instanceof Date ? date.getTime() : new Date(date).getTime());
const toDate = (value) => (value instanceof Date ? value : new Date(value));
const byCreated = (a, b) => toDate(a.createdAt) - toDate(b.createdAt);
const byStart = (a, b) => toDate(a.startAt) - toDate(b.startAt);

async function namesOf(userIds) {
  const users = await whereIn("users", "_id", userIds);
  return new Map(users.map((user) => [user._id, user.name]));
}

/** 我是否在这个组里；在的话带上组的信息。 */
async function groupAccess(groupId, userId) {
  if (!groupId || typeof groupId !== "string") return null;
  const [membership, group] = await Promise.all([
    getDoc("memberships", membershipId(groupId, userId)),
    getDoc("groups", groupId),
  ]);
  if (!membership || !group) return null;
  return {
    role: membership.role,
    id: group._id,
    name: group.name,
    color: group.color,
    inviteCode: group.inviteCode,
  };
}

/** 组员，按加入时间排序。 */
async function listGroupMembers(groupId) {
  const rows = (await all(col("memberships").where({ groupId }))).sort(byCreated);
  const names = await namesOf(rows.map((row) => row.userId));
  return rows.map((row) => ({ userId: row.userId, name: names.get(row.userId) || "搭子", role: row.role }));
}

/** 这些人在 [start, end) 里的个人占用。 */
async function blocksOf(userIds, start, end) {
  const rows = await whereIn("blocks", "userId", userIds, { startAt: _.lt(end), endAt: _.gt(start) });
  return rows.map((row) => ({
    id: row._id,
    userId: row.userId,
    title: row.title,
    startAt: toDate(row.startAt),
    endAt: toDate(row.endAt),
    hideTitle: Boolean(row.hideTitle),
  }));
}

/**
 * 这些人在 [start, end) 里参与的行程（已经去掉还有人没回复邀请的）。
 * rsvps 里冗余存了行程的起止时间，方便按时间筛。
 */
async function occupiedOf(userIds, start, end) {
  const rows = await whereIn("rsvps", "userId", userIds, { startAt: _.lt(end), endAt: _.gt(start) });
  const outingIds = [...new Set(rows.map((row) => row.outingId))];
  const [outingRows, inviteRows] = await Promise.all([
    whereIn("outings", "_id", outingIds),
    whereIn("rsvps", "outingId", outingIds, { status: "invited" }),
  ]);
  const pending = pendingOutingIds(inviteRows);
  const outings = new Map();
  for (const row of outingRows) {
    if (pending.has(row._id)) continue;
    outings.set(row._id, {
      id: row._id,
      groupId: row.groupId,
      title: row.title,
      place: row.place || null,
      startAt: toDate(row.startAt),
      endAt: toDate(row.endAt),
    });
  }
  const rsvps = rows
    .filter((row) => outings.has(row.outingId))
    .filter((row) => row.status === "going" || row.status === "maybe" || row.status === "no")
    .map((row) => ({ outingId: row.outingId, userId: row.userId, status: row.status }));
  return { outings: [...outings.values()], rsvps };
}

function entryOut(entry) {
  return {
    id: entry.id,
    userId: entry.userId,
    source: entry.source,
    level: entry.level,
    title: entry.title,
    place: entry.place,
    status: entry.status,
    groupId: entry.groupId,
    startAt: ms(entry.startAt),
    endAt: ms(entry.endAt),
  };
}

async function listGroups(userId) {
  const memberships = (await all(col("memberships").where({ userId }))).sort(byCreated);
  const groupIds = memberships.map((row) => row.groupId);
  const [groups, allMembers] = await Promise.all([
    whereIn("groups", "_id", groupIds),
    whereIn("memberships", "groupId", groupIds),
  ]);
  const byId = new Map(groups.map((group) => [group._id, group]));
  const counts = new Map();
  for (const row of allMembers) counts.set(row.groupId, (counts.get(row.groupId) || 0) + 1);
  return memberships
    .filter((row) => byId.has(row.groupId))
    .map((row) => {
      const group = byId.get(row.groupId);
      return { id: group._id, name: group.name, color: group.color, role: row.role, count: counts.get(group._id) || 1 };
    });
}

async function upcomingOutings(groupId, now) {
  const { data } = await col("outings")
    .where({ groupId, endAt: _.gt(now) })
    .orderBy("startAt", "asc")
    .limit(20)
    .get();
  return data;
}

async function groupMonth(userId, groupId, monthParam) {
  const group = await groupAccess(groupId, userId);
  if (!group) return null;

  const today = currentShanghaiYmd();
  const month = isMonthKey(monthParam) ? monthParam : monthKeyOf(today);
  const days = monthGrid(month);
  const rangeStart = dayBounds(days[0]).start;
  const rangeEnd = dayBounds(days[days.length - 1]).end;
  const now = new Date();

  const members = await listGroupMembers(groupId);
  const memberIds = members.map((member) => member.userId);
  const [blocks, occupied, upcoming] = await Promise.all([
    blocksOf(memberIds, rangeStart, rangeEnd),
    occupiedOf(memberIds, rangeStart, rangeEnd),
    upcomingOutings(groupId, now),
  ]);
  const upcomingInvites = await whereIn(
    "rsvps",
    "outingId",
    upcoming.map((row) => row._id),
    { status: "invited" },
  );
  const pendingCards = pendingOutingIds(upcomingInvites);

  return {
    group,
    month,
    today,
    days,
    viewerId: userId,
    outingCount: upcoming.filter((row) => !pendingCards.has(row._id)).length,
    members: members.map((member) => ({
      userId: member.userId,
      name: member.name,
      role: member.role,
      entries: visibleEntries({
        viewerId: userId,
        contextGroupId: groupId,
        viewerGroupIds: [groupId],
        subjectUserId: member.userId,
        subjectInContextGroup: true,
        blocks,
        outings: occupied.outings,
        rsvps: occupied.rsvps,
      }).map(entryOut),
    })),
  };
}

async function groupOutings(userId, groupId) {
  const group = await groupAccess(groupId, userId);
  if (!group) return null;
  const members = await listGroupMembers(groupId);
  const upcoming = await upcomingOutings(groupId, new Date());
  const responses = await whereIn(
    "rsvps",
    "outingId",
    upcoming.map((row) => row._id),
  );
  const names = await namesOf(responses.map((row) => row.userId));
  const pending = pendingOutingIds(responses);
  return {
    group,
    viewerId: userId,
    members: members.map((member) => ({ userId: member.userId, name: member.name })),
    outings: upcoming
      .filter((row) => !pending.has(row._id))
      .map((row) => ({
        id: row._id,
        title: row.title,
        place: row.place || null,
        startAt: ms(row.startAt),
        endAt: ms(row.endAt),
        createdBy: row.createdBy,
        responses: responses
          .filter((response) => response.outingId === row._id)
          .map((response) => ({
            userId: response.userId,
            name: names.get(response.userId) || "搭子",
            status: response.status,
          })),
      })),
  };
}

async function previewAvailability(viewerId, groupId, start, end) {
  const members = await listGroupMembers(groupId);
  if (members.length === 0) return [];
  const memberIds = members.map((member) => member.userId);
  const [blocks, occupied] = await Promise.all([blocksOf(memberIds, start, end), occupiedOf(memberIds, start, end)]);
  const people = members.map((member) => {
    const entries = visibleEntries({
      viewerId,
      contextGroupId: groupId,
      viewerGroupIds: [groupId],
      subjectUserId: member.userId,
      subjectInContextGroup: true,
      blocks,
      outings: occupied.outings,
      rsvps: occupied.rsvps,
    });
    return { userId: member.userId, name: member.name, state: availabilityDuring(entries, start, end) };
  });
  const rank = { busy: 0, maybe: 1, free: 2 };
  people.sort((a, b) => rank[a.state] - rank[b.state] || a.name.localeCompare(b.name, "zh"));
  return people;
}

async function countOpenInvites(userId) {
  const { total } = await col("rsvps")
    .where({ userId, status: "invited", endAt: _.gt(new Date()) })
    .count();
  return total;
}

async function inbox(userId) {
  const now = new Date();
  const [invitedRows, answeredRows, sentRows, myMemberships] = await Promise.all([
    all(col("rsvps").where({ userId, status: "invited", endAt: _.gt(now) })),
    all(col("rsvps").where({ userId, status: _.in(["going", "maybe"]), endAt: _.gt(now) })),
    col("outings")
      .where({ createdBy: userId, endAt: _.gt(now) })
      .orderBy("startAt", "asc")
      .limit(30)
      .get()
      .then((result) => result.data),
    all(col("memberships").where({ userId })),
  ]);
  const myGroups = new Set(myMemberships.map((row) => row.groupId));

  const otherIds = [...new Set([...invitedRows, ...answeredRows].map((row) => row.outingId))];
  const otherOutings = await whereIn("outings", "_id", otherIds);
  const outingById = new Map([...otherOutings, ...sentRows].map((row) => [row._id, row]));

  const pick = (rows) =>
    rows
      .map((row) => outingById.get(row.outingId))
      .filter((row) => row && row.createdBy !== userId && myGroups.has(row.groupId))
      .sort(byStart);
  const receivedBase = pick(invitedRows);
  const answeredBase = pick(answeredRows);
  const sentBase = sentRows.filter((row) => myGroups.has(row.groupId));

  const ids = [...new Set([...receivedBase, ...answeredBase, ...sentBase].map((row) => row._id))];
  if (ids.length === 0) return { received: [], sent: [], waiting: [] };

  const responses = await whereIn("rsvps", "outingId", ids);
  const plans = [...receivedBase, ...answeredBase, ...sentBase];
  const [names, groups] = await Promise.all([
    namesOf([...responses.map((row) => row.userId), ...plans.map((row) => row.createdBy)]),
    whereIn(
      "groups",
      "_id",
      plans.map((row) => row.groupId),
    ),
  ]);
  const groupNames = new Map(groups.map((group) => [group._id, group.name]));
  const peopleByOuting = new Map();
  for (const response of responses) {
    const list = peopleByOuting.get(response.outingId) || [];
    list.push({ userId: response.userId, name: names.get(response.userId) || "搭子", status: response.status });
    peopleByOuting.set(response.outingId, list);
  }

  const pack = (row) => {
    const people = peopleByOuting.get(row._id) || [];
    const mine = people.find((person) => person.userId === userId);
    return {
      id: row._id,
      title: row.title,
      place: row.place || null,
      startAt: ms(row.startAt),
      endAt: ms(row.endAt),
      groupId: row.groupId,
      groupName: groupNames.get(row.groupId) || "",
      createdBy: row.createdBy,
      creatorName: names.get(row.createdBy) || "有人",
      myStatus: mine ? mine.status : "",
      people,
    };
  };
  const stillPending = (row) => (peopleByOuting.get(row._id) || []).some((person) => person.status === "invited");
  return {
    received: receivedBase.map(pack),
    sent: sentBase.filter(stillPending).map(pack),
    waiting: answeredBase.filter(stillPending).map(pack),
  };
}

/** 我所在的组，以及这些组里的所有人（含自己）。 */
async function loadCircle(userId) {
  const memberships = (await all(col("memberships").where({ userId }))).sort(byCreated);
  const groupIds = memberships.map((row) => row.groupId);
  const [groupRows, memberRows] = await Promise.all([
    whereIn("groups", "_id", groupIds),
    whereIn("memberships", "groupId", groupIds),
  ]);
  const groupById = new Map(groupRows.map((group) => [group._id, group]));
  const groups = groupIds
    .filter((id) => groupById.has(id))
    .map((id) => {
      const group = groupById.get(id);
      return { id: group._id, name: group.name, color: group.color };
    });
  memberRows.sort(byCreated);
  const names = await namesOf(memberRows.map((row) => row.userId));
  const people = new Map();
  for (const row of memberRows) {
    const existing = people.get(row.userId);
    if (existing) {
      if (!existing.groupIds.includes(row.groupId)) existing.groupIds.push(row.groupId);
      continue;
    }
    people.set(row.userId, { userId: row.userId, name: names.get(row.userId) || "搭子", groupIds: [row.groupId] });
  }
  return { groups, people: [...people.values()] };
}

async function planTargets(userId) {
  const circle = await loadCircle(userId);
  return {
    groups: circle.groups,
    friends: circle.people
      .filter((person) => person.userId !== userId)
      .sort((a, b) => a.name.localeCompare(b.name, "zh"))
      .map((person) => ({
        ...person,
        groupNames: circle.groups.filter((group) => person.groupIds.includes(group.id)).map((group) => group.name),
      })),
  };
}

/** 首页日程。传 month 时是月历视图（含整月格子），否则是从现在起 90 天的列表。 */
async function agenda(userId, monthParam) {
  const now = new Date();
  const today = currentShanghaiYmd(now);
  let range = null;
  let month = null;
  let grid = null;
  if (monthParam !== undefined) {
    month = isMonthKey(monthParam) ? monthParam : monthKeyOf(today);
    grid = monthGrid(month);
    range = { start: dayBounds(grid[0]).start, end: dayBounds(grid[grid.length - 1]).end };
  }
  const start = range ? range.start : now;
  const end = range ? range.end : dayBounds(addDays(today, AGENDA_HORIZON_DAYS)).start;
  const circle = await loadCircle(userId);
  const subjectIds = [...new Set([userId, ...circle.people.map((person) => person.userId)])];

  const [blockRows, rsvpRows] = await Promise.all([
    blocksOf(subjectIds, start, end),
    whereIn("rsvps", "userId", subjectIds, { startAt: _.lt(end), endAt: _.gt(start) }),
  ]);
  const outingIds = [...new Set(rsvpRows.map((row) => row.outingId))];
  const [outingRows, inviteRows] = await Promise.all([
    whereIn("outings", "_id", outingIds),
    whereIn("rsvps", "outingId", outingIds, { status: "invited" }),
  ]);
  const pending = pendingOutingIds(inviteRows);
  const outings = outingRows
    .filter((row) => !pending.has(row._id))
    .map((row) => ({
      id: row._id,
      groupId: row.groupId,
      title: row.title,
      place: row.place || null,
      startAt: toDate(row.startAt),
      endAt: toDate(row.endAt),
    }));
  const rsvps = rsvpRows
    .filter((row) => !pending.has(row.outingId))
    .map((row) => ({ outingId: row.outingId, userId: row.userId, status: row.status }));

  return {
    today,
    month,
    grid,
    days: buildAgenda({
      viewerId: userId,
      now,
      today,
      from: range ? shanghaiYmd(range.start) : undefined,
      until: range ? shanghaiYmd(range.end) : undefined,
      groups: circle.groups,
      people: circle.people,
      blocks: blockRows,
      outings,
      rsvps,
    }),
  };
}

async function listBlocks(userId) {
  const rows = (await all(col("blocks").where({ userId }))).sort(byStart);
  return rows.map((row) => ({
    id: row._id,
    title: row.title,
    startAt: ms(row.startAt),
    endAt: ms(row.endAt),
    hideTitle: Boolean(row.hideTitle),
  }));
}

async function getBlock(userId, id) {
  const row = await getDoc("blocks", id);
  if (!row || row.userId !== userId) return null;
  return { id: row._id, title: row.title, startAt: ms(row.startAt), endAt: ms(row.endAt), hideTitle: Boolean(row.hideTitle) };
}

async function getOuting(userId, outingId) {
  const row = await getDoc("outings", outingId);
  if (!row) return null;
  const access = await groupAccess(row.groupId, userId);
  if (!access) return null;
  return {
    id: row._id,
    groupId: row.groupId,
    groupName: access.name,
    title: row.title,
    place: row.place || "",
    startAt: ms(row.startAt),
    endAt: ms(row.endAt),
    canEdit: access.role === "owner" || row.createdBy === userId,
  };
}

async function findGroupByInvite(code) {
  if (!code || typeof code !== "string") return null;
  const { data } = await col("groups").where({ inviteCode: code }).limit(1).get();
  const group = data[0];
  return group ? { id: group._id, name: group.name, color: group.color } : null;
}

module.exports = {
  groupAccess,
  listGroupMembers,
  listGroups,
  groupMonth,
  groupOutings,
  previewAvailability,
  countOpenInvites,
  inbox,
  planTargets,
  agenda,
  listBlocks,
  getBlock,
  getOuting,
  findGroupByInvite,
};
