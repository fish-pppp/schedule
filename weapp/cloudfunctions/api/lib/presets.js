// 由 scripts/sync-shared.js 从 shared/ 复制，不要直接改这个文件。
// 组名、占用和行程的标题都从这里选，不让用户自由输入。
// 个人主体小程序不能有用户自行生成的文字内容，所以只给预设选项。

const GROUP_NAMES = [
  "饭搭子",
  "咖啡搭子",
  "羽毛球搭子",
  "篮球搭子",
  "足球搭子",
  "网球搭子",
  "跑步搭子",
  "健身搭子",
  "骑行搭子",
  "爬山搭子",
  "电影搭子",
  "桌游搭子",
  "唱歌搭子",
  "旅行搭子",
  "学习搭子",
  "同事",
  "同学",
  "家人",
  "朋友",
];

const BLOCK_TITLES = ["上班", "加班", "开会", "上课", "出差", "健身", "看病", "家事", "休息", "有约", "不方便"];

const OUTING_TITLES = [
  "吃饭",
  "喝咖啡",
  "运动",
  "打球",
  "跑步",
  "爬山",
  "看电影",
  "逛街",
  "桌游",
  "唱歌",
  "旅行",
  "聚会",
  "学习",
  "开会",
];

/**
 * 页面上显示的选项。旧数据（网站迁移过来的）标题不在预设里时，把它放在最前面，
 * 这样修改时间时不会被迫改标题。
 */
function choicesWith(list, current) {
  const value = String(current || "");
  if (!value || list.includes(value)) return list.slice();
  return [value, ...list];
}

/**
 * 检查选的是不是预设值。keep 是这条记录原来的标题：没改就允许（旧数据）。
 * 返回选中的值，或者 { error }。
 */
function pickPreset(list, value, emptyMessage, keep) {
  const text = String(value == null ? "" : value).trim();
  if (!text) return { error: emptyMessage };
  if (list.includes(text) || (keep && text === keep)) return text;
  return { error: "请从选项里选一个" };
}

/** 同名组已经有了，就在后面加编号：羽毛球搭子 2。 */
function uniqueName(base, taken) {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n += 1) {
    const name = `${base} ${n}`;
    if (!used.has(name)) return name;
  }
}

module.exports = { GROUP_NAMES, BLOCK_TITLES, OUTING_TITLES, choicesWith, pickPreset, uniqueName };
