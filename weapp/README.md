# 搭子日程 · 微信小程序

网站版（仓库根目录的 Next.js 项目）迁移到微信小程序。功能和规则不变：搭子组、个人占用、约行程、邀请要同意后才上日历、跨组只显示「忙碌 / 可能忙」、法定节假日、组里某一天的时间表。

后端用**微信云开发**：不需要服务器、域名和 ICP 备案的域名；用户身份由微信自动带上，不需要注册和密码。

## 和网站版的区别

| 网站 | 小程序 |
| --- | --- |
| 邮箱 + 密码注册、忘记密码 | 微信身份自动登录，第一次进来填个昵称 |
| 复制邀请链接 | 群组页点「邀请朋友」，直接把小程序卡片发到微信 |
| Postgres + Drizzle | 云数据库（6 个集合），所有读写都经过云函数 `api` |
| 服务端组件 + Server Actions | 一个云函数 `api`，按 `action` 分发 |
| 无 | 用户填写的文字（昵称、组名、标题、地点）都经过微信内容安全检测 |

网站的数据可以导入小程序，老用户用网站的邮箱和密码把微信绑到原账号上，见下面「从网站迁移数据」。

## 目录

```
weapp/
├─ project.config.json      开发者工具项目配置（appid 要改成你的）
├─ miniprogram/             小程序前端
│  ├─ config.js             云开发环境 ID
│  ├─ pages/                15 个页面
│  ├─ components/range-picker  时间段选择组件
│  ├─ utils/                api 调用、展示逻辑
│  └─ lib/                  ← 由 shared/ 复制，不要直接改
├─ cloudfunctions/api/      唯一的云函数
│  ├─ index.js              入口和路由
│  ├─ queries.js            读取（对应原 queries.ts）
│  ├─ actions.js            写入（对应原 *-actions.ts）
│  ├─ store.js              云数据库读写
│  └─ lib/                  ← 由 shared/ 复制，不要直接改
├─ shared/                  前后端共用的逻辑：时间、可见性、日程、节假日、日时间表
├─ test/                    测试（内存版云数据库）
└─ scripts/                 同步 shared/、静态检查
```

## 上线步骤

### 1. 准备

1. 完成小程序注册（个人主体即可），在 [微信公众平台](https://mp.weixin.qq.com) →「开发管理 → 开发设置」里复制 **AppID**。
2. 安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)。
3. 把 `project.config.json` 里的 `"appid"` 换成你的 AppID。

### 2. 导入项目，开通云开发

1. 开发者工具 →「导入项目」，目录选这个 `weapp` 文件夹。
2. 点工具栏的「云开发」，按提示开通，新建一个环境。云开发需要选择套餐按月付费，价格以控制台显示为准。
3. 复制环境 ID（形如 `cloud1-xxxxxx`），填进 `miniprogram/config.js` 的 `envId`。

### 3. 建数据库集合

在云开发控制台 →「数据库」里新建这 6 个集合：

`users`、`groups`、`memberships`、`blocks`、`outings`、`rsvps`

每个集合都要把「数据权限」改成**自定义安全规则**，内容填：

```json
{ "read": false, "write": false }
```

这样前端不能直接读写数据库，只能通过云函数，跨组的标题和地点才不会泄露。

建议再加这些索引（「索引管理」），数据多了查询会快：

| 集合 | 索引字段 |
| --- | --- |
| users | `openid`（唯一） |
| groups | `inviteCode`（唯一） |
| memberships | `userId`；`groupId` |
| blocks | `userId` + `startAt` |
| outings | `groupId` + `endAt`；`createdBy` + `endAt` |
| rsvps | `userId` + `startAt`；`outingId`；`userId` + `status` + `endAt` |

### 4. 部署云函数

开发者工具左侧目录里右键 `cloudfunctions/api` →「上传并部署：云端安装依赖」。

### 5. 试用

点「编译」。第一次进来会让你填昵称；建一个搭子组，点「邀请朋友」分享给自己的另一个微信号（或用开发者工具的「多账号调试」）测试加入和约行程。

### 6. 提交审核前

- **隐私保护指引**：公众平台 →「设置 → 服务内容声明 → 用户隐私保护指引」，声明收集「微信昵称」（用于在搭子组里显示你是谁）。不填的话，昵称输入框可能用不了，审核也会被拒。
- **服务类目**：选「工具」下面和日程、效率相关的类目，以后台能选的为准。
- **小程序备案**：现在新小程序上线前都要在公众平台完成备案，个人主体可以办。
- **审核说明**：可以写「搭子组为邀请制私密小组，组外用户看不到任何内容；用户填写的文字已接入内容安全检测」。个人主体做带用户内容的小程序容易被问到这一点。

## 从网站迁移数据

网站（Vercel 上的 Neon Postgres）的用户、搭子组、占用、行程都可以导进云数据库。导入的文档带 `src: "web"`，老用户的 `users` 文档存着网站的邮箱和 better-auth 密码哈希，没有 `openid`。

1. 在仓库根目录建 `.env.migrate`，写一行 `DATABASE_URL=postgresql://...`（Vercel → 项目 → Storage → Neon 数据库里复制）。这个文件已被 git 忽略。
2. `node scripts/export-web.js`：生成 `cloudfunctions/migrate/data.json` 和 `.migrate-token`（都已被忽略，里面有邮箱和密码哈希）。
3. 上传云函数 `migrate`（云端安装依赖），然后在开发者工具里分批调用：先 `{ token, step: "info" }`，再按返回的集合顺序，每个集合反复调 `{ token, step: "write", name, offset, limit: 8 }` 直到 `next` 为 `null`，最后 `{ token, step: "prune", name }`。云函数默认 3 秒超时，所以要分批。
4. 导完删掉本地的 `data.json` 和 `.migrate-token`，把 `migrate` 重新上传成不带数据的版本或直接删除。

可以重复导入：网站的数据按原 id 覆盖，网站上删掉的也会删掉；小程序里新建的数据不动；已绑定微信的老账号保留 `openid` 和小程序里改过的昵称。注意导入过的数据如果在小程序里改过，重新导入会恢复成网站的版本，所以最后一次导入放在关网站之前。

老用户在「设置昵称」页或「我的」页点「绑定网站账号」，输入网站的邮箱和密码（云函数 `linkWebAccount`，见 `cloudfunctions/api/legacy.js`）。连续错 5 次锁 15 分钟；如果这个微信已经在小程序里建过账号，会把它的组、占用、行程合并到老账号。

## 开发

```bash
npm install     # 只需要一次，装测试工具
npm test        # 同步 shared/，跑逻辑测试、云函数测试、页面测试、静态检查
npm run sync    # 改了 shared/ 之后同步到 miniprogram/lib 和 cloudfunctions/api/lib
```

改了 `shared/` 里的文件后，要先运行 `npm run sync`，再重新部署云函数。

测试说明：

- `shared/test/`：原网站的逻辑测试，原样迁过来，跑在新的 JS 实现上。
- `test/api.test.js`：用内存版云数据库，把云函数从注册到退出组完整走一遍，重点检查跨组可见性。
- `test/pages.test.js`：在 Node 里加载页面 JS，用假的 `wx` 对象点一遍主要流程。不检查界面样式，界面要在开发者工具里看。

## 已知限制

- 底部 tab 只有文字，没有图标。要加的话，在 `miniprogram/` 下放 81×81 的 png，再在 `app.json` 的 `tabBar.list` 里配置 `iconPath` 和 `selectedIconPath`。
- 没有消息推送：被邀请时不会收到微信通知，要打开小程序看收件箱（网站版也没有）。以后可以接「订阅消息」。
- 云数据库的写入没有用事务。几个人同时操作同一个组时，极少数情况下可能出现中间状态（比如退出组时只删了一半记录），重试一次即可。
