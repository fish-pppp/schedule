// 云数据库的通用读写。集合：users, groups, memberships, blocks, outings, rsvps。
// 所有集合的权限都设成「仅管理端可读写」，前端只能通过这个云函数访问。
const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const PAGE = 1000;
const IN_CHUNK = 100;

function col(name) {
  return db.collection(name);
}

/** 拿完一个查询的所有结果（服务端单次最多 1000 条）。 */
async function all(query) {
  const out = [];
  for (let skip = 0; ; skip += PAGE) {
    const { data } = await query.skip(skip).limit(PAGE).get();
    out.push(...data);
    if (data.length < PAGE) break;
  }
  return out;
}

/** field 在 values 里，再加上 extra 条件。values 很多时分批查。 */
async function whereIn(name, field, values, extra) {
  const unique = [...new Set(values)].filter(Boolean);
  if (unique.length === 0) return [];
  const out = [];
  for (let index = 0; index < unique.length; index += IN_CHUNK) {
    const chunk = unique.slice(index, index + IN_CHUNK);
    out.push(...(await all(col(name).where({ ...(extra || {}), [field]: _.in(chunk) }))));
  }
  return out;
}

async function getDoc(name, id) {
  if (!id || typeof id !== "string") return null;
  try {
    const { data } = await col(name).doc(id).get();
    return data || null;
  } catch (error) {
    return null;
  }
}

async function first(name, where) {
  const { data } = await col(name).where(where).limit(1).get();
  return data[0] || null;
}

async function add(name, data) {
  const { _id } = await col(name).add({ data });
  return _id;
}

/** 用固定 _id 写入（不存在就新建，存在就覆盖）。 */
async function put(name, id, data) {
  await col(name).doc(id).set({ data });
}

async function patch(name, id, data) {
  await col(name).doc(id).update({ data });
}

async function remove(name, id) {
  try {
    await col(name).doc(id).remove();
  } catch (error) {
    // 已经不存在。
  }
}

async function removeWhere(name, where) {
  await col(name).where(where).remove();
}

async function updateWhere(name, where, data) {
  await col(name).where(where).update({ data });
}

function membershipId(groupId, userId) {
  return `${groupId}_${userId}`;
}

function rsvpId(outingId, userId) {
  return `${outingId}_${userId}`;
}

module.exports = {
  cloud,
  db,
  _,
  col,
  all,
  whereIn,
  getDoc,
  first,
  add,
  put,
  patch,
  remove,
  removeWhere,
  updateWhere,
  membershipId,
  rsvpId,
};
