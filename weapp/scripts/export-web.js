// 从网站的 Postgres（Vercel / Neon）导出数据，生成 cloudfunctions/migrate/data.json。
//
//   node scripts/export-web.js                 读 ../.env.migrate 里的 DATABASE_URL
//   DATABASE_URL=... node scripts/export-web.js
//
// 同时生成 .migrate-token（调用 migrate 云函数时要带上）。两个文件都已加进 .gitignore：
// data.json 里有邮箱和密码哈希，不要提交，导入完就删。
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "cloudfunctions", "migrate", "data.json");
const TOKEN_FILE = path.join(ROOT, ".migrate-token");

function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const file = path.join(ROOT, "..", ".env.migrate");
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*DATABASE_URL\s*=\s*(.*?)\s*$/);
      if (match && match[1]) return match[1].replace(/^["']|["']$/g, "");
    }
  }
  throw new Error("没有 DATABASE_URL：填进仓库根目录的 .env.migrate，或用环境变量传入");
}

const iso = (value) => (value ? new Date(value).toISOString() : null);

/** 把网站的行转换成云数据库文档。纯函数，测试里直接用。 */
function transform(tables) {
  const outingById = new Map(tables.outings.map((row) => [row.id, row]));
  return {
    users: tables.users.map((row) => ({
      _id: row.id,
      name: row.name,
      email: String(row.email || "").trim().toLowerCase(),
      passwordHash: row.password || null,
      src: "web",
      createdAt: iso(row.created_at),
    })),
    groups: tables.groups.map((row) => ({
      _id: row.id,
      name: row.name,
      inviteCode: row.invite_code,
      color: row.color,
      createdBy: row.created_by,
      src: "web",
      createdAt: iso(row.created_at),
    })),
    memberships: tables.memberships.map((row) => ({
      _id: `${row.group_id}_${row.user_id}`,
      userId: row.user_id,
      groupId: row.group_id,
      role: row.role,
      src: "web",
      createdAt: iso(row.created_at),
    })),
    blocks: tables.blocks.map((row) => ({
      _id: row.id,
      userId: row.user_id,
      title: row.title,
      startAt: iso(row.start_at),
      endAt: iso(row.end_at),
      hideTitle: Boolean(row.hide_title),
      src: "web",
      createdAt: iso(row.created_at),
    })),
    outings: tables.outings.map((row) => ({
      _id: row.id,
      groupId: row.group_id,
      title: row.title,
      place: row.place && row.place.trim() ? row.place : null,
      startAt: iso(row.start_at),
      endAt: iso(row.end_at),
      createdBy: row.created_by,
      src: "web",
      createdAt: iso(row.created_at),
    })),
    rsvps: tables.rsvps
      .filter((row) => outingById.has(row.outing_id))
      .map((row) => {
        const outing = outingById.get(row.outing_id);
        return {
          _id: `${row.outing_id}_${row.user_id}`,
          outingId: row.outing_id,
          groupId: outing.group_id,
          userId: row.user_id,
          status: row.status,
          startAt: iso(outing.start_at),
          endAt: iso(outing.end_at),
          src: "web",
          updatedAt: iso(row.updated_at),
        };
      }),
  };
}

async function main() {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  const rows = async (sql) => (await client.query(sql)).rows;
  try {
    const tables = {
      users: await rows(`
        select u.id, u.name, u.email, u.created_at, a.password
        from "user" u
        left join account a on a.user_id = u.id and a.provider_id = 'credential'
        order by u.created_at`),
      groups: await rows(`select * from buddy_group order by created_at`),
      memberships: await rows(`select * from membership order by created_at`),
      blocks: await rows(`select * from personal_block order by created_at`),
      outings: await rows(`select * from outing order by created_at`),
      rsvps: await rows(`select * from rsvp order by updated_at`),
    };
    const token = crypto.randomBytes(24).toString("hex");
    const data = {
      exportedAt: new Date().toISOString(),
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
      ...transform(tables),
    };
    fs.writeFileSync(OUT, JSON.stringify(data));
    fs.writeFileSync(TOKEN_FILE, token);
    const noPassword = data.users.filter((user) => !user.passwordHash).length;
    console.log("导出完成:", path.relative(ROOT, OUT));
    for (const name of ["users", "groups", "memberships", "blocks", "outings", "rsvps"]) {
      console.log(`  ${name}: ${data[name].length}`);
    }
    if (noPassword) console.log(`  注意：${noPassword} 个用户没有密码，没法用邮箱密码绑定`);
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("导出失败:", error.message);
    process.exit(1);
  });
}

module.exports = { transform };
