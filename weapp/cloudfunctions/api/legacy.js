// 网站老账号绑定微信。网站的数据由 cloudfunctions/migrate 导入，老用户的 users 文档带 src: "web"、
// email 和 passwordHash（网站 better-auth 的 scrypt 哈希），没有 openid。
// 用户在小程序里输入网站的邮箱和密码，验证通过后把当前微信绑到这个老账号上。
const crypto = require("node:crypto");
const { col, all, getDoc, first, put, patch, remove, updateWhere, membershipId, rsvpId } = require("./store.js");

const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;

// 和 @better-auth/utils/password（Node 版）完全一致：salt 是十六进制字符串，直接当作 scrypt 的 salt。
const SCRYPT = { N: 16384, r: 16, p: 1, dkLen: 64 };

function scryptKey(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password.normalize("NFKC"),
      salt,
      SCRYPT.dkLen,
      { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 128 * SCRYPT.N * SCRYPT.r * 2 },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

async function verifyWebPassword(hash, password) {
  const [salt, key] = String(hash || "").split(":");
  if (!salt || !key || !/^[0-9a-f]+$/i.test(key)) return false;
  const expected = Buffer.from(key, "hex");
  const actual = await scryptKey(password, salt);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

/** 把小程序里先建的账号（fromId）的数据并到网站老账号（toId）上，然后删掉 fromId。 */
async function mergeInto(fromId, toId) {
  const memberships = await all(col("memberships").where({ userId: fromId }));
  for (const row of memberships) {
    const targetId = membershipId(row.groupId, toId);
    const existing = await getDoc("memberships", targetId);
    if (!existing) {
      await put("memberships", targetId, { userId: toId, groupId: row.groupId, role: row.role, createdAt: row.createdAt });
    } else if (row.role === "owner" && existing.role !== "owner") {
      await patch("memberships", targetId, { role: "owner" });
    }
    await remove("memberships", row._id);
  }

  const rsvps = await all(col("rsvps").where({ userId: fromId }));
  for (const row of rsvps) {
    const targetId = rsvpId(row.outingId, toId);
    if (!(await getDoc("rsvps", targetId))) {
      const { _id, ...fields } = row;
      await put("rsvps", targetId, { ...fields, userId: toId });
    }
    await remove("rsvps", row._id);
  }

  await updateWhere("blocks", { userId: fromId }, { userId: toId });
  await updateWhere("outings", { createdBy: fromId }, { createdBy: toId });
  await updateWhere("groups", { createdBy: fromId }, { createdBy: toId });
  await remove("users", fromId);
}

async function linkWebAccount(openid, input) {
  const email = String(input.email || "").trim().toLowerCase();
  const password = String(input.password || "");
  if (!email || !password) return { error: "填上网站的邮箱和密码" };

  const legacy = await first("users", { src: "web", email });
  // 邮箱不存在和密码错用同一句话，免得被拿来试探谁注册过。
  const wrong = { error: "邮箱或密码不对" };
  if (!legacy || !legacy.passwordHash) return wrong;

  const now = Date.now();
  if (legacy.lockedUntil && new Date(legacy.lockedUntil).getTime() > now) {
    return { error: "试错太多次了，15 分钟后再试" };
  }
  if (legacy.openid && legacy.openid !== openid) return { error: "这个网站账号已经绑定了别的微信" };

  if (!(await verifyWebPassword(legacy.passwordHash, password))) {
    const failures = (legacy.failedLogins || 0) + 1;
    await patch(
      "users",
      legacy._id,
      failures >= MAX_FAILURES ? { failedLogins: 0, lockedUntil: new Date(now + LOCK_MS) } : { failedLogins: failures },
    );
    return wrong;
  }

  const current = await first("users", { openid });
  if (current && current._id !== legacy._id) await mergeInto(current._id, legacy._id);
  await patch("users", legacy._id, { openid, failedLogins: 0, lockedUntil: null, linkedAt: new Date() });
  return { user: { id: legacy._id, name: legacy.name }, merged: Boolean(current && current._id !== legacy._id) };
}

module.exports = { linkWebAccount, verifyWebPassword };
