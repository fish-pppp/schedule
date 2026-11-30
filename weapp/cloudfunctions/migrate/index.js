// 一次性云函数：把网站（Vercel 上的 Postgres）导出的数据写进云数据库。
// data.json 由 scripts/export-web.js 生成，和这个函数一起上传；用完就删掉这个函数。
// 可以重复运行：网站的数据按原 id 覆盖写入；网站上已删除的数据也会删掉；小程序里新建的数据不动。
// 老用户已经绑定微信的，保留 openid 和昵称以外的小程序状态。
const crypto = require("node:crypto");
const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const DATE_FIELDS = ["createdAt", "updatedAt", "startAt", "endAt"];
const ORDER = ["users", "groups", "memberships", "blocks", "outings", "rsvps"];

function revive(doc) {
  const out = {};
  for (const [key, value] of Object.entries(doc)) {
    if (key === "_id") continue;
    out[key] = DATE_FIELDS.includes(key) && value ? new Date(value) : value;
  }
  return out;
}

async function getDoc(name, id) {
  try {
    const { data } = await db.collection(name).doc(id).get();
    return data || null;
  } catch (error) {
    return null;
  }
}

async function allWeb(name) {
  const out = [];
  for (let skip = 0; ; skip += 1000) {
    const { data } = await db.collection(name).where({ src: "web" }).skip(skip).limit(1000).get();
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

// 云函数默认 3 秒超时，所以分批调用：每次写一段（write），每个集合写完再清理一次（prune）。
async function writeUsers(rows) {
  for (const row of rows) {
    const fields = revive(row);
    const existing = await getDoc("users", row._id);
    if (existing) {
      // 已绑定微信的老账号：只更新网站那边的字段，不动 openid；昵称以小程序里改过的为准。
      const patch = { email: fields.email, passwordHash: fields.passwordHash, src: "web" };
      if (!existing.openid) patch.name = fields.name;
      await db.collection("users").doc(row._id).update({ data: patch });
    } else {
      await db.collection("users").doc(row._id).set({ data: fields });
    }
  }
}

async function writePlain(name, rows) {
  for (const row of rows) {
    await db.collection(name).doc(row._id).set({ data: revive(row) });
  }
}

/** 删掉网站上已经没有的数据。已绑定微信的老账号保留。 */
async function prune(name, rows) {
  const keep = new Set(rows.map((row) => row._id));
  let removed = 0;
  for (const doc of await allWeb(name)) {
    if (keep.has(doc._id) || (name === "users" && doc.openid)) continue;
    await db.collection(name).doc(doc._id).remove();
    removed += 1;
  }
  return removed;
}

/**
 * event: { token, step: "info" }                       → 各集合条数
 *        { token, step: "write", name, offset, limit } → 写一段，返回 next（写完为 null）
 *        { token, step: "prune", name }                → 返回删掉的条数
 */
exports.main = async (event) => {
  let data;
  try {
    data = require("./data.json");
  } catch (error) {
    return { error: "没有 data.json，先运行 scripts/export-web.js" };
  }
  return handle(data, event);
};

async function handle(data, event) {
  const input = event || {};
  const token = String(input.token || "");
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  if (!token || hash !== data.tokenHash) return { error: "token 不对" };

  if (input.step === "info") {
    const counts = {};
    for (const name of ORDER) counts[name] = (data[name] || []).length;
    return { exportedAt: data.exportedAt, order: ORDER, counts };
  }
  const name = String(input.name || "");
  if (!ORDER.includes(name)) return { error: "未知集合 " + name };
  const rows = data[name] || [];
  if (input.step === "write") {
    const offset = Math.max(0, Number(input.offset) || 0);
    const limit = Math.min(100, Math.max(1, Number(input.limit) || 30));
    const slice = rows.slice(offset, offset + limit);
    if (name === "users") await writeUsers(slice);
    else await writePlain(name, slice);
    return { written: slice.length, next: offset + limit < rows.length ? offset + limit : null };
  }
  if (input.step === "prune") return { removed: await prune(name, rows) };
  return { error: "未知步骤" };
}

exports.handle = handle;
