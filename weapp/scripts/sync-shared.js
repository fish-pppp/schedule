// 把 shared/ 里的逻辑复制到小程序和云函数里。改了 shared/ 之后运行 npm run sync。
// 小程序和云函数都不能 require 自己目录以外的文件，所以只能复制。
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const source = path.join(root, "shared");
const targets = [path.join(root, "miniprogram", "lib"), path.join(root, "cloudfunctions", "api", "lib")];
const header = "// 由 scripts/sync-shared.js 从 shared/ 复制，不要直接改这个文件。\n";

const files = fs.readdirSync(source).filter((name) => name.endsWith(".js"));
for (const target of targets) {
  fs.mkdirSync(target, { recursive: true });
  for (const name of files) {
    const text = fs.readFileSync(path.join(source, name), "utf8");
    fs.writeFileSync(path.join(target, name), header + text);
  }
  console.log(`synced ${files.length} files -> ${path.relative(root, target)}`);
}
