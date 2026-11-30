// 静态检查小程序：页面文件齐全、JS 语法、require 路径、WXML 标签配对、事件处理函数存在。
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..", "miniprogram");
const app = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));
const problems = [];

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

for (const page of app.pages) {
  for (const ext of ["js", "wxml", "json"]) {
    if (!fs.existsSync(path.join(root, `${page}.${ext}`))) problems.push(`${page}.${ext} missing`);
  }
}
for (const tab of app.tabBar.list) {
  if (!app.pages.includes(tab.pagePath)) problems.push(`tab ${tab.pagePath} not in pages`);
}

const files = walk(root);
for (const file of files.filter((f) => f.endsWith(".js"))) {
  const code = fs.readFileSync(file, "utf8");
  try {
    new vm.Script(code, { filename: file });
  } catch (error) {
    problems.push(`${path.relative(root, file)}: ${error.message}`);
  }
  for (const match of code.matchAll(/require\("([^"]+)"\)/g)) {
    const target = path.resolve(path.dirname(file), match[1]);
    if (!fs.existsSync(target)) problems.push(`${path.relative(root, file)}: require ${match[1]} not found`);
  }
}

for (const file of files.filter((f) => f.endsWith(".json"))) {
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const [name, comp] of Object.entries(json.usingComponents || {})) {
    if (!fs.existsSync(path.join(root, `${comp}.js`))) problems.push(`${path.relative(root, file)}: component ${name} missing`);
  }
}

const VOID = new Set(["input", "checkbox", "switch", "image", "icon", "progress", "slider", "radio", "textarea", "template"]);
for (const file of files.filter((f) => f.endsWith(".wxml"))) {
  const rel = path.relative(root, file);
  const text = fs.readFileSync(file, "utf8").replace(/<!--[\s\S]*?-->/g, "");
  const stack = [];
  for (const match of text.matchAll(/<(\/?)([a-zA-Z-]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g)) {
    const [, closing, tag, , selfClosing] = match;
    if (selfClosing) continue;
    if (closing) {
      const top = stack.pop();
      if (top !== tag) problems.push(`${rel}: </${tag}> closes <${top}>`);
    } else if (!(VOID.has(tag) && /\/>$/.test(match[0])) && !(tag === "template" && / is=/.test(match[0]))) {
      stack.push(tag);
    }
  }
  if (stack.length) problems.push(`${rel}: unclosed ${stack.join(",")}`);

  const jsFile = file.replace(/\.wxml$/, ".js");
  if (!fs.existsSync(jsFile)) continue;
  const js = fs.readFileSync(jsFile, "utf8");
  for (const match of text.matchAll(/bind:?(?:tap|change|input|blur)="([a-zA-Z]+)"/g)) {
    const handler = match[1];
    if (!new RegExp(`\\b${handler}\\s*\\(`).test(js)) problems.push(`${rel}: handler ${handler} not in ${path.basename(jsFile)}`);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`ok: ${app.pages.length} pages, ${files.length} files checked`);
