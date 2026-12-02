// 用内存数据库把云函数从头走一遍：注册、建组、加入、占用、约行程、跨组可见性、退出。
const assert = require("node:assert/strict");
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
const { addDays, currentShanghaiYmd, monthKeyOf } = require("../shared/time.js");

async function call(openid, action, data = {}) {
  sdk.__as(openid);
  return main({ action, ...data });
}

async function ok(openid, action, data) {
  const result = await call(openid, action, data);
  assert.equal(result.error, undefined, `${action} failed: ${result.error}`);
  return result;
}

const today = currentShanghaiYmd();
const day = addDays(today, 3);
const month = monthKeyOf(day);
const slot = { startDate: day, startTime: "14:00", endDate: day, endTime: "16:00" };

test("full flow", async (t) => {
  sdk.__reset();

  await t.test("browsing works without a profile, actions need one", async () => {
    assert.deepEqual(await call("o1", "me"), { user: null });
    const agenda = await call("o1", "agenda");
    assert.equal(agenda.guest, true);
    assert.equal(agenda.needProfile, undefined);
    assert.deepEqual(agenda.days, []);
    assert.deepEqual((await call("o1", "listGroups")).groups, []);
    assert.equal((await call("o1", "inviteCount")).count, 0);
    assert.equal((await call("o1", "inbox")).guest, true);
    assert.equal((await call("o1", "planTargets")).guest, true);
    assert.equal((await call("o1", "createGroup", { name: "x" })).needProfile, true);
    assert.equal((await call("o1", "listBlocks")).needProfile, true);
    assert.equal(sdk.__dump("users").length, 0);
    assert.equal(sdk.__dump("groups").length, 0);
  });

  await t.test("register and content check", async () => {
    const bad = await call("o1", "register", { name: "违规词" });
    assert.match(bad.error, /不合规/);
    const empty = await call("o1", "register", { name: "  " });
    assert.equal(empty.error, "先写一个昵称");
    await ok("o1", "register", { name: "小明" });
    await ok("o2", "register", { name: "小红" });
    await ok("o3", "register", { name: "小刚" });
    const me = await ok("o1", "me");
    assert.equal(me.user.name, "小明");
  });

  let groupA;
  let groupB;
  let ids;
  await t.test("create and join groups", async () => {
    groupA = (await ok("o1", "createGroup", { name: "饭搭子" })).id;
    const page = await ok("o1", "groupMonth", { groupId: groupA });
    const code = page.group.inviteCode;
    assert.equal(code.length, 8);
    const peek = await ok("o2", "peekInvite", { code });
    assert.equal(peek.group.name, "饭搭子");
    await ok("o2", "joinGroup", { code });
    await ok("o2", "joinGroup", { code }); // 重复加入没事
    const bad = await call("o2", "joinGroup", { code: "nope" });
    assert.equal(bad.error, "这个邀请链接失效了");

    groupB = (await ok("o3", "createGroup", { name: "羽毛球搭子" })).id;
    const pageB = await ok("o3", "groupMonth", { groupId: groupB });
    await ok("o2", "joinGroup", { code: pageB.group.inviteCode });

    const groups = await ok("o2", "listGroups");
    assert.deepEqual(
      groups.groups.map((g) => [g.name, g.count, g.role]),
      [
        ["饭搭子", 2, "member"],
        ["羽毛球搭子", 2, "member"],
      ],
    );
    const outsider = await call("o3", "groupMonth", { groupId: groupA });
    assert.match(outsider.error, /找不到/);

    const members = await ok("o1", "groupMembers", { groupId: groupA });
    ids = Object.fromEntries(members.members.map((m) => [m.name, m.userId]));
    const membersB = await ok("o3", "groupMembers", { groupId: groupB });
    for (const m of membersB.members) ids[m.name] = m.userId;
  });

  await t.test("blocks respect hideTitle", async () => {
    await ok("o2", "createBlock", { title: "加班", ...slot, startTime: "09:00", endTime: "12:00", hideTitle: false });
    const secret = await ok("o2", "createBlock", {
      title: "看病",
      ...slot,
      startTime: "18:00",
      endTime: "19:00",
      hideTitle: true,
    });
    const page = await ok("o1", "groupMonth", { groupId: groupA, month });
    const red = page.members.find((m) => m.name === "小红");
    assert.deepEqual(
      red.entries.map((e) => [e.level, e.title]),
      [
        ["detail", "加班"],
        ["busy", null],
      ],
    );
    const own = await ok("o2", "groupMonth", { groupId: groupA, month });
    assert.ok(own.members.find((m) => m.name === "小红").entries.some((e) => e.title === "看病"));

    const stolen = await call("o1", "getBlock", { id: secret.id });
    assert.equal(stolen.error, "找不到这段占用");
    await ok("o1", "deleteBlock", { id: secret.id }); // 别人删不掉
    assert.equal((await ok("o2", "listBlocks")).blocks.length, 2);

    const tooLong = await call("o2", "createBlock", { title: "加班", ...slot, endDate: addDays(day, 40) });
    assert.equal(tooLong.error, "一次最长 31 天");
  });

  await t.test("only preset names and titles are accepted", async () => {
    // 个人主体小程序不能有用户自行生成的文字，组名和标题只能从预设里选。
    assert.equal((await call("o1", "createGroup", { name: "随便写的" })).error, "请从选项里选一个");
    assert.equal((await call("o1", "createGroup", { name: "" })).error, "先选一个组名");
    assert.equal((await call("o2", "createBlock", { title: "随便写的", ...slot })).error, "请从选项里选一个");
    const badOuting = await call("o1", "createOuting", {
      groupId: groupA,
      title: "随便写的",
      ...slot,
      participants: [ids["小明"]],
    });
    assert.equal(badOuting.error, "请从选项里选一个");

    // 同名组自动加编号。
    const second = await ok("o1", "createGroup", { name: "饭搭子" });
    const names = (await ok("o1", "listGroups")).groups.map((g) => g.name);
    assert.deepEqual(names, ["饭搭子", "饭搭子 2"]);
    await ok("o1", "leaveGroup", { groupId: second.id });

    // 旧数据的标题不在预设里，只改时间时可以原样保留。
    const legacy = await ok("o2", "createBlock", { title: "上班", ...slot, startTime: "06:00", endTime: "07:00" });
    sdk.__dump("blocks").find((b) => b._id === legacy.id).title = "早起遛狗";
    await ok("o2", "updateBlock", { id: legacy.id, title: "早起遛狗", ...slot, startTime: "06:30", endTime: "07:00" });
    const changed = await call("o2", "updateBlock", { id: legacy.id, title: "随便写的", ...slot });
    assert.equal(changed.error, "请从选项里选一个");
    await ok("o2", "deleteBlock", { id: legacy.id });
  });

  let outingB;
  await t.test("pending invites stay off calendars until everyone answers", async () => {
    const created = await ok("o3", "createOuting", {
      groupId: groupB,
      title: "打球",
      ...slot,
      participants: [ids["小刚"], ids["小红"]],
    });
    outingB = created.id;
    // 网站迁移过来的旧行程可能带地点；小程序里已经不能填地点了，这里模拟一条旧数据。
    sdk.__dump("outings").find((o) => o._id === outingB).place = "体育馆";
    assert.equal(created.asksOthers, true);

    const inbox2 = await ok("o2", "inbox");
    assert.deepEqual(
      inbox2.received.map((p) => [p.title, p.creatorName, p.groupName]),
      [["打球", "小刚", "羽毛球搭子"]],
    );
    assert.equal((await ok("o2", "inviteCount")).count, 1);
    const inbox3 = await ok("o3", "inbox");
    assert.equal(inbox3.sent.length, 1);

    const pageA = await ok("o1", "groupMonth", { groupId: groupA, month });
    const red = pageA.members.find((m) => m.name === "小红");
    assert.equal(red.entries.filter((e) => e.source === "outing").length, 0);

    const notMember = await call("o1", "answerInvite", { outingId: outingB, accept: true });
    assert.match(notMember.error, /不在/);
    await ok("o2", "answerInvite", { outingId: outingB, accept: true });
    assert.equal((await ok("o2", "inviteCount")).count, 0);
    const again = await call("o2", "answerInvite", { outingId: outingB, accept: true });
    assert.equal(again.error, "这个邀请已经处理过了");
  });

  await t.test("other groups only see busy, own group sees details", async () => {
    const pageA = await ok("o1", "groupMonth", { groupId: groupA, month });
    const red = pageA.members.find((m) => m.name === "小红");
    const outing = red.entries.find((e) => e.source === "outing");
    assert.deepEqual([outing.level, outing.title, outing.place, outing.groupId], ["busy", null, null, null]);

    const pageB = await ok("o3", "groupMonth", { groupId: groupB, month });
    const redB = pageB.members.find((m) => m.name === "小红").entries.find((e) => e.source === "outing");
    assert.deepEqual([redB.level, redB.title, redB.place], ["detail", "打球", "体育馆"]);
    assert.equal(pageB.outingCount, 1);

    const agenda1 = await ok("o1", "agenda");
    const dayEntry = agenda1.days.find((d) => d.ymd === day);
    const labels = dayEntry.others.map((o) => `${o.name}:${o.label}`);
    assert.deepEqual(labels, ["小红:加班", "小红:忙碌", "小红:忙碌"]);
    assert.ok(!JSON.stringify(agenda1).includes("体育馆"));
    assert.ok(!JSON.stringify(agenda1).includes("看病"));

    const agenda2 = await ok("o2", "agenda", { month });
    assert.equal(agenda2.month, month);
    const mine = agenda2.days.find((d) => d.ymd === day).mine.map((m) => m.title);
    assert.deepEqual(mine, ["加班", "打球", "看病"]);

    const preview = await ok("o1", "checkAvailability", { groupId: groupA, ...slot });
    assert.deepEqual(
      preview.people.map((p) => [p.name, p.state]),
      [
        ["小红", "busy"],
        ["小明", "free"],
      ],
    );
  });

  await t.test("rsvp, edit permissions, revise time", async () => {
    await ok("o2", "setRsvp", { outingId: outingB, status: "maybe" });
    const pageA = await ok("o1", "groupMonth", { groupId: groupA, month });
    const outing = pageA.members.find((m) => m.name === "小红").entries.find((e) => e.source === "outing");
    assert.equal(outing.level, "maybe");

    const denied = await call("o2", "updateOuting", { outingId: outingB, title: "改名", ...slot });
    assert.equal(denied.error, "只有发起人或组长能改这个行程");
    const editable = await ok("o2", "getOuting", { outingId: outingB });
    assert.equal(editable.canEdit, false);

    const later = { ...slot, startTime: "17:00", endTime: "18:00" };
    await ok("o3", "updateOuting", { outingId: outingB, title: "运动", place: "别处", ...later });
    const rsvps = sdk.__dump("rsvps").filter((r) => r.outingId === outingB);
    assert.ok(rsvps.every((r) => new Date(r.startAt).toISOString().endsWith("09:00:00.000Z")));

    await ok("o2", "reviseOutingTime", { outingId: outingB, ...slot });
    const statuses = Object.fromEntries(
      sdk
        .__dump("rsvps")
        .filter((r) => r.outingId === outingB)
        .map((r) => [r.userId, r.status]),
    );
    assert.equal(statuses[ids["小红"]], "going");
    assert.equal(statuses[ids["小刚"]], "invited");
    const inbox3 = await ok("o3", "inbox");
    // 发起人自己被重新邀请时，出现在「我发出的」里，并带同意按钮（myStatus 为 invited）。
    assert.equal(inbox3.received.length, 0);
    assert.deepEqual(
      inbox3.sent.map((p) => p.myStatus),
      ["invited"],
    );
    await ok("o3", "answerInvite", { outingId: outingB, accept: true });

    const outings = await ok("o3", "groupOutings", { groupId: groupB });
    assert.equal(outings.outings[0].title, "运动");
    assert.equal(outings.outings[0].place, "体育馆", "旧地点保留，不能从小程序改");
  });

  await t.test("solo outing goes straight onto the calendar", async () => {
    const solo = await ok("o1", "createOuting", { groupId: groupA, title: "跑步", ...slot, participants: [ids["小明"]] });
    assert.equal(solo.asksOthers, false);
    const stranger = await call("o1", "createOuting", {
      groupId: groupA,
      title: "x",
      ...slot,
      participants: [ids["小刚"]],
    });
    assert.equal(stranger.error, "有人不是这个搭子组的");
    const agenda = await ok("o1", "agenda");
    assert.ok(agenda.days.find((d) => d.ymd === day).mine.some((m) => m.title === "跑步"));
  });

  await t.test("plan targets list friends with shared groups", async () => {
    const targets = await ok("o2", "planTargets");
    assert.deepEqual(
      targets.friends.map((f) => [f.name, f.groupNames.join("、")]),
      [
        ["小刚", "羽毛球搭子"],
        ["小明", "饭搭子"],
      ].sort((a, b) => a[0].localeCompare(b[0], "zh")),
    );
  });

  await t.test("leaving hands over ownership and clears rsvps; last one dissolves", async () => {
    await ok("o3", "leaveGroup", { groupId: groupB });
    const membersB = await ok("o2", "groupMembers", { groupId: groupB });
    assert.deepEqual(
      membersB.members.map((m) => [m.name, m.role]),
      [["小红", "owner"]],
    );
    assert.equal(sdk.__dump("rsvps").filter((r) => r.userId === ids["小刚"]).length, 0);

    const dissolved = await ok("o2", "leaveGroup", { groupId: groupB });
    assert.equal(dissolved.dissolved, true);
    assert.equal(sdk.__dump("outings").filter((o) => o.groupId === groupB).length, 0);
    assert.equal(sdk.__dump("rsvps").filter((r) => r.groupId === groupB).length, 0);
    assert.equal((await ok("o2", "listGroups")).groups.length, 1);

    const missing = await call("o3", "leaveGroup", { groupId: groupA });
    assert.equal(missing.error, "你不在这个组里");
  });

  await t.test("rename and delete", async () => {
    const renamed = await ok("o2", "renameGroup", { groupId: groupA, name: "朋友" });
    assert.equal(renamed.name, "朋友");
    const free = await call("o2", "renameGroup", { groupId: groupA, name: "新名字" });
    assert.equal(free.error, "请从选项里选一个");
    const outings = await ok("o2", "groupOutings", { groupId: groupA });
    const run = outings.outings.find((o) => o.title === "跑步");
    const denied = await call("o2", "deleteOuting", { outingId: run.id });
    assert.match(denied.error, /只有发起人或组长/);
    await ok("o1", "deleteOuting", { outingId: run.id });
    assert.equal((await ok("o1", "groupOutings", { groupId: groupA })).outings.length, 0);
  });
});
