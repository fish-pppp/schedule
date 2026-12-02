// 在 Node 里跑小程序页面的 JS：假的 wx 对象，callFunction 直接调用真实云函数（内存数据库）。
// 检查页面逻辑能跑通、拿到的数据形状对、跳转去对的地方。不检查界面长什么样。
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
const time = require("../shared/time.js");

const root = path.join(__dirname, "..", "miniprogram");
const nav = [];
const toasts = [];
let openid = "";
let modal = { confirm: true, content: "" };
let current = null;
const globalData = {};

global.wx = {
  cloud: {
    init() {},
    callFunction({ data }) {
      sdk.__as(openid);
      return main(data).then((result) => ({ result }));
    },
  },
  showToast: (opts) => toasts.push(opts.title),
  setTabBarBadge() {},
  removeTabBarBadge() {},
  setNavigationBarTitle() {},
  stopPullDownRefresh() {},
  pageScrollTo() {},
  navigateTo: ({ url, complete }) => {
    nav.push(["navigateTo", url]);
    if (complete) complete();
  },
  redirectTo: ({ url, complete }) => {
    nav.push(["redirectTo", url]);
    if (complete) complete();
  },
  switchTab: ({ url }) => nav.push(["switchTab", url]),
  reLaunch: ({ url, complete }) => {
    nav.push(["reLaunch", url]);
    if (complete) complete();
  },
  navigateBack: () => nav.push(["navigateBack"]),
  showModal: ({ success }) => success({ confirm: modal.confirm, content: modal.content }),
  showActionSheet: ({ success }) => success({ tapIndex: 0 }),
};
global.App = () => {};
global.Component = () => {};
global.getApp = () => ({ globalData });
global.getCurrentPages = () => (current ? [current] : []);

let captured = null;
global.Page = (config) => {
  captured = config;
};

function setPath(target, key, value) {
  const parts = key.replace(/\[(\d+)\]/g, ".$1").split(".");
  let node = target;
  for (const part of parts.slice(0, -1)) node = node[part];
  node[parts[parts.length - 1]] = value;
}

const wait = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));

async function open(route, options = {}) {
  const file = path.join(root, `${route}.js`);
  delete require.cache[require.resolve(file)];
  require(file);
  const page = Object.assign({}, captured);
  page.data = structuredClone(captured.data || {});
  page.route = route;
  page.options = options;
  page.setData = function setData(patch, callback) {
    for (const [key, value] of Object.entries(patch)) setPath(this.data, key, value);
    if (callback) callback();
  };
  current = page;
  if (page.onLoad) page.onLoad(options);
  if (page.onShow) page.onShow();
  await wait();
  return page;
}

function tap(dataset) {
  return { currentTarget: { dataset }, detail: {} };
}

function lastNav() {
  return nav[nav.length - 1];
}

const day = time.addDays(time.currentShanghaiYmd(), 2);

test("pages run end to end against the cloud function", async (t) => {
  sdk.__reset();
  let groupId;
  let code;

  await t.test("a new user can browse first, then sets a name only when starting", async () => {
    openid = "o1";
    const navsBefore = nav.length;
    const home = await open("pages/home/home");
    // 审核要求：先浏览，不能一进来就要求设置昵称。
    assert.equal(nav.length, navsBefore, "home must not redirect a new user");
    assert.equal(home.data.guest, true);
    assert.deepEqual(home.data.days, []);
    const groups = await open("pages/groups/groups");
    assert.deepEqual(groups.data.groups, []);
    assert.equal(nav.length, navsBefore, "groups must not redirect a new user");
    // 要操作时才去设置昵称，而且是 navigateTo，可以返回。
    const newGroup = await open("pages/group-new/group-new");
    newGroup.pick(tap({ value: "朋友" }));
    newGroup.save();
    await wait(50);
    assert.equal(lastNav()[0], "navigateTo");
    assert.match(lastNav()[1], /^\/pages\/onboard\/onboard\?next=/);
    const onboard = await open("pages/onboard/onboard", { next: encodeURIComponent("/pages/home/home") });
    onboard.save();
    assert.equal(onboard.data.error, "先写一个昵称");
    onboard.onInput({ detail: { value: "小明" } });
    onboard.save();
    await wait(700);
    assert.deepEqual(lastNav(), ["reLaunch", "/pages/home/home"]);
  });

  await t.test("create a group and share it", async () => {
    const page = await open("pages/group-new/group-new");
    // 组名只能点选预设，不能自己写。
    assert.ok(page.data.choices.includes("饭搭子"));
    page.save();
    assert.equal(page.data.error, "先选一个组名");
    page.pick(tap({ value: "饭搭子" }));
    page.save();
    await wait(700);
    const [kind, url] = lastNav();
    assert.equal(kind, "redirectTo");
    groupId = url.split("groupId=")[1];
    const group = await open("pages/group/group", { groupId });
    assert.equal(group.data.group.name, "饭搭子");
    assert.ok(group.data.weeks.length >= 4);
    assert.equal(group.data.weeks[0].cells.length, 7);
    const share = group.onShareAppMessage();
    code = share.path.split("code=")[1];
    assert.equal(code, group.data.group.inviteCode);
  });

  await t.test("a friend joins from the share card, setting a name on the way", async () => {
    openid = "o2";
    const join = await open("pages/join/join", { code });
    assert.equal(join.data.group.name, "饭搭子");
    assert.equal(join.data.needName, true);
    join.onInput({ detail: { value: "小红" } });
    join.join();
    await wait();
    assert.deepEqual(lastNav(), ["redirectTo", `/pages/group/group?groupId=${groupId}`]);
    const bad = await open("pages/join/join", { code: "nope" });
    assert.equal(bad.data.group, null);
  });

  await t.test("friend adds a hidden block; it shows as busy for the other member", async () => {
    const edit = await open("pages/block-edit/block-edit", { date: day });
    assert.equal(edit.data.pickerInit.startDay, day);
    assert.ok(edit.data.choices.includes("看病"));
    edit.onTitle(tap({ value: "看病" }));
    edit.onHide({ detail: { value: true } });
    edit.save();
    await wait(700);
    assert.equal(lastNav()[0], "navigateBack");
    const list = await open("pages/blocks/blocks");
    assert.equal(list.data.blocks.length, 1);
    assert.match(list.data.blocks[0].line, /只显示忙碌/);

    openid = "o1";
    const group = await open("pages/group/group", { groupId, month: time.monthKeyOf(day) });
    const cell = group.data.weeks.flatMap((week) => week.cells).find((c) => c.ymd === day);
    assert.deepEqual(
      cell.marks.map((m) => m.label),
      ["忙"],
    );
    const dayPage = await open("pages/day/day", { groupId, day });
    assert.equal(dayPage.data.blocks.length, 1);
    assert.equal(dayPage.data.blocks[0].people[0].label, "忙碌");
    assert.equal(dayPage.data.free.length, 1);
    assert.ok(Math.abs(dayPage.data.blocks[0].top - 19 * 48) < 1);
  });

  await t.test("plan → new outing with availability → invite lands in friend's inbox", async () => {
    const plan = await open("pages/plan/plan", { date: day });
    assert.equal(plan.data.groups.length, 1);
    assert.equal(plan.data.friends[0].name, "小红");
    plan.pickFriend(tap({ id: plan.data.friends[0].userId }));
    const [, url] = lastNav();
    assert.match(url, /^\/pages\/outing-new\/outing-new\?groupId=/);
    const params = Object.fromEntries(url.split("?")[1].split("&").map((kv) => kv.split("=")));

    const form = await open("pages/outing-new/outing-new", params);
    assert.equal(form.data.friendName, "小红");
    assert.equal(form.data.selectedCount, 2);
    assert.equal(form.data.asksOthers, true);
    form.onRange({ detail: Object.assign({}, form.data.pickerInit, { startTime: "18:00", endTime: "20:00" }) });
    await wait(400);
    const red = form.data.people.find((p) => p.name === "小红");
    assert.equal(red.state, "busy");
    form.submit();
    assert.equal(form.data.error, "先选去做什么");
    form.onTitle(tap({ value: "吃饭" }));
    form.submit();
    await wait(700);
    assert.deepEqual(lastNav(), ["switchTab", "/pages/inbox/inbox"]);

    openid = "o2";
    const inbox = await open("pages/inbox/inbox");
    assert.equal(inbox.data.sections[0].key, "received");
    const item = inbox.data.sections[0].items[0];
    assert.equal(item.title, "吃饭");
    assert.equal(item.canAnswer, true);
    inbox.toggle(tap({ section: 0, index: 0 }));
    assert.equal(inbox.data.sections[0].items[0].open, true);
    inbox.accept(tap({ id: item.id }));
    await wait();
    assert.equal(inbox.data.sections.length, 0);
  });

  await t.test("home list and calendar show the agreed outing", async () => {
    openid = "o1";
    const home = await open("pages/home/home");
    const entry = home.data.days.find((d) => d.ymd === day);
    assert.ok(entry.mine.some((m) => m.title === "吃饭"));
    assert.ok(entry.others.some((o) => o.label === "忙碌"));
    home.showCalendar();
    await wait();
    assert.equal(home.data.calendar, true);
    home.pickDay(tap({ ymd: day }));
    assert.equal(home.data.selected, day);
    assert.equal(home.data.selectedDay.ymd, day);
    home.nextMonth();
    await wait();
    assert.equal(home.data.month, time.addMonths(time.monthKeyOf(time.currentShanghaiYmd()), 1));
    home.openItem(tap({ href: entry.mine.find((m) => m.title === "吃饭").href }));
    assert.match(lastNav()[1], /^\/pages\/outings\/outings\?groupId=/);
  });

  await t.test("outings list: rsvp, edit, revise from inbox", async () => {
    const outings = await open("pages/outings/outings", { groupId });
    const plan = outings.data.outings[0];
    assert.equal(plan.title, "吃饭");
    assert.equal(plan.canEdit, true);
    assert.match(plan.summary, /参加 /);
    outings.rsvp(tap({ id: plan.id, status: "maybe" }));
    await wait();
    assert.equal(outings.data.outings[0].myStatus, "maybe");

    const edit = await open("pages/outing-edit/outing-edit", { outingId: plan.id });
    assert.equal(edit.data.title, "吃饭");
    assert.equal(edit.data.pickerInit.startTime, "18:00");
    edit.onTitle(tap({ value: "聚会" }));
    edit.save();
    await wait(700);
    assert.equal(lastNav()[0], "navigateBack");

    openid = "o2";
    const revise = await open("pages/outing-edit/outing-edit", { outingId: plan.id, mode: "revise" });
    assert.equal(revise.data.revise, true);
    revise.onRange({ detail: Object.assign({}, revise.data.pickerInit, { allDay: true }) });
    revise.save();
    await wait(700);
    openid = "o1";
    const inbox = await open("pages/inbox/inbox");
    // 小明是发起人，被重新邀请时出现在「我发出的」里，带同意按钮。
    const item = inbox.data.sections.find((s) => s.key === "sent").items[0];
    assert.equal(item.canAnswer, true);
    assert.equal(item.title, "聚会");
    assert.match(item.line, /全天/);
  });

  await t.test("account rename, group rename, leave", async () => {
    const account = await open("pages/account/account");
    assert.equal(account.data.name, "小明");
    account.onInput({ detail: { value: "明明" } });
    account.save();
    await wait(700);
    assert.equal(account.data.saved, "明明");

    const group = await open("pages/group/group", { groupId });
    group.rename();
    const [kind, url] = lastNav();
    assert.equal(kind, "navigateTo");
    const params = Object.fromEntries(url.split("?")[1].split("&").map((kv) => kv.split("=")));
    const rename = await open("pages/group-new/group-new", params);
    assert.equal(rename.data.renaming, true);
    assert.equal(rename.data.name, "饭搭子");
    rename.pick(tap({ value: "同事" }));
    rename.save();
    await wait();
    assert.deepEqual(lastNav(), ["navigateBack"]);
    await group.load();
    assert.equal(group.data.group.name, "同事");

    group.leave();
    await wait(700);
    assert.deepEqual(lastNav(), ["switchTab", "/pages/groups/groups"]);
    const groups = await open("pages/groups/groups");
    assert.equal(groups.data.groups.length, 0);
  });
});
