// 网站数据导入 + 老账号绑定微信。用内存数据库跑：导出转换 → 分批导入 → 邮箱密码绑定 → 合并 → 重复导入。
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const test = require("node:test");
const Module = require("node:module");
const path = require("node:path");

const fakePath = path.join(__dirname, "fake-sdk.js");
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function resolve(request, ...rest) {
  if (request === "wx-server-sdk") return fakePath;
  return originalResolve.call(this, request, ...rest);
};

const sdk = require("./fake-sdk.js");
const { main } = require("../cloudfunctions/api/index.js");
const { handle } = require("../cloudfunctions/migrate/index.js");
const { transform } = require("../scripts/export-web.js");
const { verifyWebPassword } = require("../cloudfunctions/api/legacy.js");
const { addDays, currentShanghaiYmd, dayBounds } = require("../shared/time.js");

// 用 @better-auth/utils 0.5.1 的 hashPassword("旧密码pass123") 生成，确认和网站的哈希格式一致。
const BETTER_AUTH_HASH =
  "ef3c496a3f327f53654beeba23513e72:83498002aa9b6bed4e0746d2fd5907fc2774f785ffc1b7f2d15aa66232bfc5bebbd64f9213e544d2c1e88b9fd9225932eb2dc2fafda2a7a5852a4f32f909ea05";
const PASSWORD = "旧密码pass123";
const TOKEN = "test-token";

const day = addDays(currentShanghaiYmd(), 2);
const start = new Date(dayBounds(day).start.getTime() + 19 * 3600e3);
const end = new Date(start.getTime() + 2 * 3600e3);
const created = new Date("2026-10-01T08:00:00Z");

function webTables(overrides = {}) {
  return {
    users: [
      { id: "wu1", name: "小王", email: "Wang@Example.com", created_at: created, password: BETTER_AUTH_HASH },
      { id: "wu2", name: "小李", email: "li@example.com", created_at: created, password: BETTER_AUTH_HASH },
    ],
    groups: [{ id: "wg1", name: "羽毛球", invite_code: "abc23456", color: "#c6533a", created_by: "wu1", created_at: created }],
    memberships: [
      { id: "m1", user_id: "wu1", group_id: "wg1", role: "owner", created_at: created },
      { id: "m2", user_id: "wu2", group_id: "wg1", role: "member", created_at: new Date("2026-10-02T08:00:00Z") },
    ],
    blocks: [
      { id: "wb1", user_id: "wu1", title: "加班", start_at: start, end_at: end, hide_title: false, created_at: created },
    ],
    outings: [
      { id: "wo1", group_id: "wg1", title: "打球", place: "体育馆", start_at: start, end_at: end, created_by: "wu1", created_at: created },
    ],
    rsvps: [
      { id: "r1", outing_id: "wo1", user_id: "wu1", status: "going", updated_at: created },
      { id: "r2", outing_id: "wo1", user_id: "wu2", status: "invited", updated_at: created },
    ],
    ...overrides,
  };
}

function exportData(tables) {
  return JSON.parse(
    JSON.stringify({
      exportedAt: new Date().toISOString(),
      tokenHash: crypto.createHash("sha256").update(TOKEN).digest("hex"),
      ...transform(tables),
    }),
  );
}

/** 按真实调用方式分批导入：info → 每个集合 write（分段）→ prune。 */
async function runImport(data) {
  const info = await handle(data, { token: TOKEN, step: "info" });
  assert.equal(info.error, undefined);
  const report = {};
  for (const name of info.order) {
    let offset = 0;
    while (offset !== null) {
      const result = await handle(data, { token: TOKEN, step: "write", name, offset, limit: 1 });
      assert.equal(result.error, undefined);
      offset = result.next;
    }
    report[name] = (await handle(data, { token: TOKEN, step: "prune", name })).removed;
  }
  return report;
}

async function call(openid, action, data = {}) {
  sdk.__as(openid);
  return main({ action, ...data });
}

async function ok(openid, action, data) {
  const result = await call(openid, action, data);
  assert.equal(result.error, undefined, `${action} failed: ${result.error}`);
  return result;
}

test("password hashes from the website verify", async () => {
  assert.equal(await verifyWebPassword(BETTER_AUTH_HASH, PASSWORD), true);
  assert.equal(await verifyWebPassword(BETTER_AUTH_HASH, "wrong"), false);
  assert.equal(await verifyWebPassword("garbage", PASSWORD), false);
});

test("import and link", async (t) => {
  sdk.__reset();
  const data = exportData(webTables());

  await t.test("migrate rejects a wrong token", async () => {
    assert.equal((await handle(data, { token: "nope", step: "info" })).error, "token 不对");
  });

  await t.test("imports every table with dates restored", async () => {
    await runImport(data);
    assert.equal(sdk.__dump("users").length, 2);
    const block = sdk.__dump("blocks")[0];
    assert.ok(block.startAt instanceof Date);
    assert.equal(block.startAt.getTime(), start.getTime());
    const rsvp = sdk.__dump("rsvps").find((row) => row.userId === "wu2");
    assert.equal(rsvp._id, "wo1_wu2");
    assert.equal(rsvp.groupId, "wg1");
    assert.equal(sdk.__dump("users").find((u) => u._id === "wu1").email, "wang@example.com");
  });

  await t.test("a new WeChat user links with email and password", async () => {
    assert.deepEqual(await call("ow1", "me"), { user: null });
    assert.equal((await call("ow1", "linkWebAccount", { email: "wang@example.com", password: "bad" })).error, "邮箱或密码不对");
    assert.equal((await call("ow1", "linkWebAccount", { email: "nobody@example.com", password: PASSWORD })).error, "邮箱或密码不对");
    const linked = await ok("ow1", "linkWebAccount", { email: " WANG@example.com ", password: PASSWORD });
    assert.deepEqual(linked.user, { id: "wu1", name: "小王" });
    assert.equal(linked.merged, false);
    assert.deepEqual((await ok("ow1", "me")).user, { id: "wu1", name: "小王", web: true });
  });

  await t.test("old data shows up after linking", async () => {
    const agenda = await ok("ow1", "agenda");
    assert.ok(JSON.stringify(agenda).includes("加班"), "block missing from agenda");
    // 小李的邀请还没回复，按规则这个行程先不上日历，在发起人的收件箱「我发出的」里。
    assert.ok(JSON.stringify(await ok("ow1", "inbox")).includes("打球"), "outing missing from inbox");
    const groups = await ok("ow1", "listGroups");
    assert.deepEqual(groups.groups.map((g) => g.name), ["羽毛球"]);
    // 网站的邀请码在小程序里照样能用。
    assert.equal((await ok("ow9", "peekInvite", { code: "abc23456" })).group.name, "羽毛球");
  });

  await t.test("another WeChat cannot take a linked account", async () => {
    assert.equal(
      (await call("ow2", "linkWebAccount", { email: "wang@example.com", password: PASSWORD })).error,
      "这个网站账号已经绑定了别的微信",
    );
  });

  await t.test("five wrong passwords lock the account", async () => {
    for (let i = 0; i < 5; i += 1) {
      assert.equal((await call("ow2", "linkWebAccount", { email: "li@example.com", password: "bad" })).error, "邮箱或密码不对");
    }
    assert.equal(
      (await call("ow2", "linkWebAccount", { email: "li@example.com", password: PASSWORD })).error,
      "试错太多次了，15 分钟后再试",
    );
    const li = sdk.__dump("users").find((u) => u._id === "wu2");
    li.lockedUntil = new Date(Date.now() - 1000);
  });

  await t.test("a mini program account merges into the old one", async () => {
    await ok("ow2", "register", { name: "李新号" });
    const { id: newGroup } = await ok("ow2", "createGroup", { name: "饭搭子" });
    await ok("ow2", "createBlock", { title: "上课", hideTitle: false, startDate: day, startTime: "08:00", endDate: day, endTime: "10:00" });
    const linked = await ok("ow2", "linkWebAccount", { email: "li@example.com", password: PASSWORD });
    assert.equal(linked.merged, true);
    assert.equal(linked.user.id, "wu2");
    const groups = (await ok("ow2", "listGroups")).groups.map((g) => g.name).sort();
    assert.deepEqual(groups, ["饭搭子", "羽毛球"].sort());
    const blocks = (await ok("ow2", "listBlocks")).blocks.map((b) => b.title);
    assert.deepEqual(blocks, ["上课"]);
    assert.equal(sdk.__dump("users").filter((u) => u.openid === "ow2").length, 1);
    assert.equal(sdk.__dump("groups").find((g) => g._id === newGroup).createdBy, "wu2");
    // 网站上的邀请还在收件箱里，可以接受。
    assert.equal((await ok("ow2", "inviteCount")).count, 1);
    await ok("ow2", "answerInvite", { outingId: "wo1", accept: true });
  });

  await t.test("re-import updates website data and keeps mini program data", async () => {
    const tables = webTables();
    tables.blocks = [];
    tables.users[0].name = "王在网站改名";
    const removed = await runImport(exportData(tables));
    assert.equal(removed.blocks, 1);
    // 已绑定微信的老账号：openid 保留，昵称以小程序为准。
    const wang = sdk.__dump("users").find((u) => u._id === "wu1");
    assert.equal(wang.openid, "ow1");
    assert.equal(wang.name, "小王");
    // 小程序里建的组和占用不受影响。
    assert.deepEqual((await ok("ow2", "listBlocks")).blocks.map((b) => b.title), ["上课"]);
    assert.equal((await ok("ow2", "listGroups")).groups.length, 2);
  });
});
