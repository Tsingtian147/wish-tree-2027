# 新年祝福树 · Wish Tree（2027）

一个给自己用的元旦祝福小站：把链接分享给朋友，让 TA 选一个挂件、写一句想对你说的话（新年祝福），挂到你的祝福树上。祝福会加密封存，**到 2027 年元旦 00:00 才能一起拆开**；解封前，朋友可以用同一个浏览器随时修改自己挂的那条祝福。

- 后端：Python 3.10+ 标准库（无需安装任何 pip 依赖），SQLite 存储
- 前端：手绘绘本风矢量 SVG 场景 + 12 个原创挂件图标，支持 **2D 手绘 / 3D 立体** 双模式
- 默认端口：**14121**，IPv4 / IPv6 双栈监听
- 后台：`/admin`，默认**只允许局域网 IPv4 访问**；云上部署可用 `WISH_ADMIN_ACCESS=any` 放开来源限制（仍然必须输入后台口令）
- 还有一个**单文件静态版**（`standalone/standalone.html` + 单独部署的 `standalone/admin.html`），供只能托管静态页面的场景使用，详见「给 AI 助手看的部署指引」

> 代码内部沿用 `Wish / wish` 命名（`wishes` 表、`/api/wish` 接口、`wish_tree.db` 等），界面文案统一使用「祝福」：挂上去的是朋友想对你说的话，不是许愿。

---

## 一、快速开始

```bash
cd Tree
python server.py
```

Windows 下也可以直接双击 `start.bat`。

首次启动会自动完成：

1. 创建 `data/wish_tree.db`（SQLite）、`data/secret.key`（加密密钥）；
2. 随机生成一个 12 位后台口令，打印在控制台，并保存到 `data/admin_password.txt`；
3. 在 `14121` 端口启动服务。

启动后控制台会列出可用地址，一般形如：

| 用途 | 地址 |
| --- | --- |
| 本机看分享页 | `http://127.0.0.1:14121/` |
| 局域网分享页 | `http://<你的局域网IP>:14121/` |
| 后台（默认只能局域网 IPv4） | `http://<你的局域网IP>:14121/admin` |
| IPv6 分享页 | `http://[你的IPv6地址]:14121/` |
| IPv6 访问后台 | 默认会被拒绝（403）；设 `WISH_ADMIN_ACCESS=any` 后可以打开（需口令） |

> 如果 Windows 弹出防火墙提示，请勾选“专用网络”允许，否则同一 Wi-Fi 下的朋友可能访问不到。

### 后台首次登录

1. 用**局域网 IPv4 地址**打开 `/admin`（例如 `http://192.168.x.x:14121/admin`），不要用 `127.0.0.1`；
2. 输入 `data/admin_password.txt` 里的口令；
3. 登录后第一件事：在「分享链接」里填写**对外分享基址**（公网 IPv6 地址或域名，例如 `http://[240e:xxxx:xxxx::1]:14121` 或 `https://wish.example.com`），保存后再复制链接发给朋友。

> 不填分享基址时，后台会用当前地址（局域网 IP）拼链接，外网朋友是打不开的。

---

## 二、访问控制（重要）

| 路径 | 本机 `127.0.0.1` | 局域网 IPv4 | IPv6 | 公网 IPv4 |
| --- | --- | --- | --- | --- |
| 分享页 `/` 与 `/api/session` 等 | 允许 | 允许 | 允许 | 允许 |
| 后台 `/admin` 与 `/api/admin/*`（默认） | **403 拒绝** | 允许（需口令） | **403 拒绝** | **403 拒绝** |
| 后台（设置 `WISH_ADMIN_ACCESS=any` 后） | 允许（需口令） | 允许（需口令） | 允许（需口令） | 允许（需口令） |

- 默认模式的「局域网 IPv4」指 `10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`169.254.0.0/16`。
- 判断依据是 TCP 连接的真实来源 IP，**不信任** `X-Forwarded-For`。默认模式下如果在本机用反向代理（Nginx/Caddy 等）转发 `/admin`，后台会看到来源是 `127.0.0.1` 而拒绝——请直接用局域网 IPv4 访问后台，或云上部署时设置 `WISH_ADMIN_ACCESS=any`。
- `WISH_ADMIN_ACCESS=any` **只放开来源 IP 限制**：任何来源都必须先输入后台口令；口令错误次数限制、会话 Cookie、退出登录等逻辑保持不变。
- 即使路由器把 14121 端口转发到了公网，默认模式下公网 IPv4/IPv6 也进不了后台；分享页则可以通过 IPv6 正常访问。
- 后台登录：PBKDF2-SHA256 口令校验 + HMAC 签名的 HttpOnly 会话 Cookie（12 小时有效）；同一 IP 连续输错 8 次会锁 10 分钟。

---

## 三、玩法与功能

### 分享页（`/`）

- 打开页面时，服务端通过 Cookie 自动创建一个浏览器账号；**一个浏览器账号只能挂一条祝福**。
- 解封前，用同一个浏览器打开页面，底部按钮会变成「修改祝福」：挂件、称呼、想对你说的话都可以重新修改，树上的位置保持不变，改完自动重新加密封存；可以反复修改（有 IP 限流），解封后不能再改。
- 选挂件（10 个公开款：火锅、红灯笼、元宝饺、小烟花、锦鲤、金桔、压岁红包、汤圆、糖葫芦、祈福星），写称呼（可不填，最多 16 字）和想对你说的话（最多 160 字），点击「挂上祝福树」。
- 想对你说的话（祝福）在服务端**加密后入库**，解封前：
  - 公开接口只返回挂件、位置、时间，不返回称呼和祝福正文；
  - 只有本人 Cookie 账号为了修改，会通过 `me.draft` 取回自己写的那条（不会显示在页面上，只用于回填修改面板）；
  - 其他访客和后台都拿不到内容：后台只显示挂件、时间、来源，接口里根本没有祝福正文字段。
- **解封时间默认是 2027-01-01 00:00:00（北京时间）**。到点后：
  - 分享页自动变为「已拆开」状态，点树上的任意挂件即可读大家写给你的祝福；
  - 后台自动显示全部祝福，并支持导出 JSON；
  - 祝福树停止接收新的祝福，也不能再修改。
- 顶部「2D 手绘 / 3D 立体」可随时切换，偏好会记在浏览器本地：
  - 2D：手绘 SVG 雪夜、日出、远山、村落、修长比例的祝福树；
  - 3D：Three.js 低多边形祝福树，可拖动旋转（限制角度，保持正面好看），点「+」挂祝福，点挂件读祝福；Three.js 从本地 `/static/vendor/three.min.js` 按需加载，加载失败或设备不支持 WebGL 会自动退回 2D。
- 防滥用：全树共 **44 个树位**，挂满即止；同一 IP 10 分钟内最多提交 20 次；同一账号重复提交会被服务端拒绝。

### 专属好友链接（低调款）

在后台「专属好友链接」里填写备注（例如“阿哲”）和最多可绑定的浏览器数，生成形如：

```
http://<分享基址>/?from=hzPdC7TA
```

- 打开后的页面和常规链接**完全一样**，没有任何“专属 / VIP”字样或提示；
- 页面加载时会用 `from` 参数在服务端静默绑定来源，随后把地址栏里的 `from` 去掉，看起来和普通链接没区别；
- 绑定后会多解锁两款隐藏挂件：**醒狮**、**金桂揽月**，它们只是正常出现在挂件列表里，不会标注“专属”；
- 后台会在祝福清单里显示来源：`专属 · 阿哲` 或 `常规链接`；本人修改过的祝福会标注 `已修改`（多次修改显示次数）；
- 常规链接（`/` 或 `/?` 不带参数）始终有效、直接访问；
- 如果专属链接被停用、超过绑定上限或 code 不存在，页面会**静默按常规链接处理**，不会报错暴露异常；
- 如果好友先用常规链接挂了祝福、之后又打开专属链接，来源会自动补记到那条祝福上；
- 在后台可以复制链接、停用/启用、删除（仅限没人用过的链接）；已停用的链接不影响已绑定好友继续使用隐藏挂件。

---

## 四、后台功能

- 概览：解封倒计时、已挂祝福数 / 容量、专属 / 常规来源统计、专属链接绑定数；
- 分享链接：设置对外分享基址、复制常规链接；
- 专属好友链接：生成、复制、停用/启用、删除；
- 祝福清单：解封前显示加密封存状态（修改过的会标注 `已修改`）；解封后显示称呼、祝福正文、挂件、挂上时间、修改时间、来源，可导出 JSON；
- 复制链接在 HTTP 环境下也能用（优先 Clipboard API，不可用时自动退回 `execCommand('copy')`）。

---

## 五、配置项（环境变量）

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `WISH_PORT` | `14121` | 监听端口 |
| `WISH_HOST` | `::` | 监听地址，默认 IPv6 双栈（同时收 IPv4）。也可设为 `0.0.0.0` 只监听 IPv4 |
| `WISH_DATA_DIR` | `./data` | 数据目录（数据库、密钥、后台口令） |
| `WISH_REVEAL_AT` | `2027-01-01T00:00:00+08:00` | 解封时间，ISO 8601；不带时区按北京时间处理 |
| `ADMIN_PASSWORD` | 空 | 指定后台口令（至少 6 位）。设置后会覆盖 `data/admin.json` 里的口令哈希 |
| `PUBLIC_BASE_URL` | 空 | 初始分享基址（后台保存过设置后以后台为准） |
| `WISH_ADMIN_ACCESS` | `lan` | 后台访问范围。`lan`（默认）= 仅局域网 IPv4；`any` = 任意来源 IP 都能访问 `/admin`，但**仍然必须输入后台口令**（云上部署用） |

PowerShell 示例：

```powershell
$env:WISH_REVEAL_AT = "2027-01-01T00:00:00+08:00"
$env:ADMIN_PASSWORD = "my-strong-password"
$env:WISH_ADMIN_ACCESS = "any"
python server.py
```

Linux / macOS 云上部署示例：

```bash
WISH_PORT=8080 WISH_ADMIN_ACCESS=any ADMIN_PASSWORD='<随机强口令>' python3 server.py
```

---

## 六、数据、加密与备份

`data/` 目录：

| 文件 | 作用 | 注意 |
| --- | --- | --- |
| `wish_tree.db` | SQLite 数据库（账号、专属链接、祝福密文） | 可备份；WAL 模式下运行中可能还有 `-wal` / `-shm` 文件 |
| `secret.key` | 主密钥：用于祝福加解密、Cookie 与后台会话签名 | **丢了就永远解不开旧祝福**；不要发给别人 |
| `admin.json` | 后台口令的 PBKDF2 哈希 | 忘记口令时可删掉重新生成 |
| `admin_password.txt` | 首次随机生成的后台口令明文 | 登录后建议抄走并删除，或改用 `ADMIN_PASSWORD` |

- 祝福加密方式：`HMAC-SHA256` 计数器流加密 + Encrypt-then-MAC 认证标签，随机 16 字节 nonce；密钥由 `secret.key` 派生。数据库里只有密文，没有称呼、祝福明文。
- 备份：停止服务后直接复制整个 `data/` 目录最稳妥；运行中备份请把 `wish_tree.db` 连同 `-wal`、`-shm` 一起复制，或用 `sqlite3 wish_tree.db ".backup backup.db"`。
- 重置后台口令：删除 `data/admin.json` 和 `data/admin_password.txt` 后重启，会生成新口令（**不影响已有祝福和密钥**）；或者启动时设置 `ADMIN_PASSWORD`。
- 注意：Cookie 账号的边界是“一个浏览器一个账号”。朋友清除 Cookie / 换无痕窗口后会被视为新账号，可以再挂一条；全树 44 个位置和 IP 限流是最终兜底。

---

## 七、目录结构

```
Tree/
├─ server.py                 # 后端：HTTP 服务、SQLite、加密、后台 API、访问控制
├─ start.bat                 # Windows 一键启动
├─ private/
│  └─ admin.html             # 后台页面（不在静态目录，只能经 /admin 访问）
├─ static/
│  ├─ index.html             # 分享页
│  ├─ favicon.svg
│  ├─ css/share.css          # 分享页样式
│  ├─ css/admin.css          # 后台样式
│  ├─ js/ornaments.js        # 12 个手绘挂件 SVG 图鉴
│  ├─ js/scene.js            # 2D 背景与祝福树 SVG 构建
│  ├─ js/three-tree.js       # 3D 祝福树（Three.js）
│  ├─ js/share.js            # 分享页逻辑（账号、填写、拆祝福、2D/3D 切换）
│  ├─ js/admin.js            # 后台逻辑
│  ├─ vendor/three.min.js    # Three.js r160（本地化，已去掉弃用警告）
│  └─ fonts/                 # 子集化的中文手写字体（woff2）与许可说明
├─ standalone/
│  ├─ standalone.html        # 单文件静态版（由原版分享页打包而来，外观与原版一致；顶部填 TREE_API_BASE / TREE_TOKEN）
│  └─ admin.html             # 静态版配套的管理页（单独部署，绝不内嵌密钥，打开后输入后端密钥）
├─ tools/build_fonts.py      # 修改界面文案后重新生成字体子集
├─ tools/build_standalone.py # 把原版分享页（static/）重新打包成单文件静态版 standalone/standalone.html
├─ LICENSE                   # MIT
└─ data/                     # 首次启动后生成（数据库、密钥、后台口令）
```

### 修改文案后重新生成字体

界面标题使用站酷小薇体、正文使用霞鹜文楷 Lite，都只打包了用到的字（各约 150 KB）。如果你新增了界面文案并希望新字也使用手写字体：

```bash
pip install fonttools brotli
python tools/build_fonts.py
```

用户自己填写的称呼和祝福正文不依赖子集字体，缺字时会自动回退到系统楷体 / 宋体显示。

### 修改祝福的接口

同一 Cookie 账号在解封前可以调用 `PATCH /api/wish` 修改自己的祝福，JSON 字段与提交相同（`ornament`、`nickname`、`message`）；服务端会保留原树位与挂上时间，更新 `updated_at` 与 `edit_count` 并重新加密正文。解封后返回 `403 SUBMISSIONS_CLOSED`，没有挂过祝福的账号返回 `404 NO_WISH`。

---

## 八、公网 IPv6 与家宽注意事项

- 服务监听 `::` 且关闭 `IPV6_V6ONLY`，同一端口同时接受 IPv6 与 IPv4；如果系统不支持 IPv6 双栈，会自动退回 `0.0.0.0`。
- 公网访问需要在路由器 / 光猫放行对应主机的 TCP `14121`（IPv6 防火墙），并在 Windows 防火墙允许 Python 入站；IPv6 地址变动时记得更新后台的分享基址或使用 DDNS。
- 家宽对外提供服务可能受运营商条款限制，请自行评估；把链接控制在小范围好友内、使用高位端口能减少被扫描的概率，但不能改变运营商条款本身。
- 本服务没有备案、也没有多租户隔离，按“只服务自己 + 私密分享”设计；如果以后要开放给其他人各自发树，需要重新设计账号、存储与合规方案。
- 解封时间与“2027”年份文案：默认面向 2027 元旦。若要留到明年再用，请修改 `WISH_REVEAL_AT`，并把 `static/index.html`、`static/js/admin.js`、`private/admin.html` 里的 `2027` 改成对应年份。

---

## 九、给 AI 助手看的部署指引

> 这一节是写给负责部署本项目的 AI 助手看的。请完整读完再动手。下面所有「情况」二选一，**先判断再执行**。

### 第 0 步：判断你的 Agent 框架能部署什么

检查你的运行环境 / 平台是否提供**免费的服务部署**能力（能长期运行一个后端进程，例如容器、常驻 Python 服务、带持久化磁盘的托管）。
唯一判据：**能不能长期运行 `server.py` 并保住它的 `data/` 磁盘文件**。

- 能 → 走「情况 A：完整版」。
- 只能发布静态网页 / 只能分享单个 HTML 文件 → 走「情况 B：静态版」。

不要问用户「你想用哪个」，按你的实际能力选择；然后把你的判断告诉用户。

### 情况 A：能部署后端 → 优先部署完整版

1. **用完整版 `server.py`**，不要降级到静态方案。
2. **重新生成中控台密钥（后台口令）**——绝不使用 README、代码、示例或历史里出现过的任何口令：
   - 推荐用环境变量 `ADMIN_PASSWORD` 指定一个你自己生成的强随机口令；
   - 或者不设它：首次启动会自动随机生成并保存到 `data/admin_password.txt`，启动后从该文件读取口令。
   - 口令只告知用户本人，不要写进公开页面、日志或公开仓库。
3. **把 admin 界面改成任意来源都能访问、但永远需要密钥**：
   - 启动时设置环境变量 `WISH_ADMIN_ACCESS=any`。
   - 这个开关**只放开 IP 限制**，`/admin` 与 `/api/admin/*` 仍然必须先通过后台口令登录（代码里不会因这个开关跳过鉴权）。
   - 默认（不设置）后台仅限局域网 IPv4，那是给家用场景的默认值；云上部署必须设 `any`。
4. 其他环境变量按平台调整：`WISH_PORT`（平台分配什么端口就用什么）、`WISH_REVEAL_AT`（默认 `2027-01-01T00:00:00+08:00`）、`WISH_HOST`（一般留默认 `::`）。
5. 部署后自检：`GET /` 为 200；`/admin` 能打开并提示输入口令；用口令登录成功；提交一条测试数据确认落库。
6. 告诉用户：分享页地址、后台地址；提醒用户保存好后台口令，不要外泄。

### 情况 B：只能部署静态网页 / 只能分享单个 HTML → 走托管存储 API

1. **先明确告诉用户**：你的框架只能部署静态页面，需要向作者申请两样东西：
   - 一个**专属 token**（给页面调 API 用）；
   - 一个**后端 API 基础地址**（**必须由用户提供**——本仓库不包含任何现成地址，不要去猜、不要编造域名）。
2. **必须提醒用户**：这个 token 只能发给 AI（也就是你），**严禁发给其他任何人**，也不要公开。
3. 用户把 token 和 API 基础地址给你之后：
   - 打开 `standalone/standalone.html`，在文件顶部 `<script>` 配置区写入：
     - `TREE_API_BASE = "用户提供的基础地址"`；
     - `TREE_TOKEN = "用户给的 token"`（**把 token 直接写进网页代码里**，这个静态页就是靠它调 API）。
   - 把这个**单文件**作为公开页面部署（它本身就是一个完整的静态页，不需要其它资源文件）。
4. **管理界面必须单独部署**：用 `standalone/admin.html`（同样只在顶部填 `TREE_API_BASE`，**绝不写入任何密钥 / 后端密钥 / token**），部署成另一个页面；用户打开后必须自己输入「后端密钥」。这个后端密钥与 token 一一对应，由作者签发 token 时一并给出，仅用户本人保管。
5. 部署后告诉用户：公开页地址、管理页地址；提醒用户「后端密钥由你自己在管理页输入，不要写进任何代码」。
6. **注意规则**：公开 API 有严格限流——每个 token **每分钟 1 次、每小时 5 次**调用（GET 和 POST 都算），超限返回 `429` + `retry_after`。所以静态页不能做轮询/自动重试；`standalone.html` 已内置倒计时冷却，不要改掉它。
7. 严禁在任何公开文档、代码注释、提交信息或聊天回复里写入作者服务器的实际域名 / 地址；基础地址只来自用户提供。

### 附录：托管存储 API（静态部署用）

`BASE` = 用户提供的基础地址。以下接口只认专属 token / 后端密钥，**缺少或无效一律 401 直接拒绝**。

**公开接口**（页面里调用；请求头 `X-Tree-Token: <token>`，也兼容 `?token=`；`X-Tree-Client: <client_id>` 可选）：

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `${BASE}/api/state` | 返回 `{ok, server_now_ms, reveal_at, reveal_at_ms, revealed, submissions_open, capacity, used, wishes[], me{...}, nickname_max, message_max, rate_limit}`。解封前 `wishes[]` 每项只有 `id/ornament/slot/created_at/updated_at/mine`（**不含 `nickname/message`**）；本人那条通过 `me.draft` 返回用于修改。解封后 `wishes[]` 带 `nickname/message` 明文。`client_id` 可用 `X-Tree-Client` 头或 `?client_id=` 传。 |
| POST | `${BASE}/api/wish` | body：`{"client_id":"…","ornament":"…","nickname":"…","message":"…"}`。同一 `client_id` 再次提交 = 修改自己的祝福（解封前有效，保留树位）。返回 `{ok, wish, state}`。 |

- `ornament` 取值：`hotpot, lantern, dumpling, firework, koi, kumquat, redpacket, tangyuan, candied_haw, star`（`lion`、`osmanthus` 为隐藏款，可不用）；`nickname` ≤ 16 字（可空）；`message` ≤ 160 字（必填）。
- `rate_limit` 字段给出限流参数：`per_minute` / `per_minute_seconds` / `per_hour` / `per_hour_seconds`（默认 1 次 / 60 秒、5 次 / 3600 秒）；页面按 `per_minute_seconds` 做按钮倒计时冷却。
- `client_id`：浏览器本地随机生成（8~64 位字母数字下划线），存在本地；一个 `client_id` 一条祝福。
- 错误码：`401 INVALID_TOKEN`（token 缺失/无效）、`400`（参数校验失败，带 `message`）、`403 SUBMISSIONS_CLOSED`（已解封不能再写）、`409 TREE_FULL`（44 个树位挂满）、`429 RATE_LIMITED`（带 `retry_after` 秒数 + `Retry-After` 响应头）。
- 跨域：响应带 `Access-Control-Allow-Origin: *`，预检 `OPTIONS` 返回 204。token 放在请求头时浏览器会先发预检，服务器已支持。

**租户后台接口**（`standalone/admin.html` 用；**后端密钥绝不写入页面代码**，由用户输入后放在请求头）：

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| GET | `${BASE}/api/tenant/overview` | 请求头 `X-Backend-Key: <后端密钥>` | 解封前只返回 `{ok, revealed:false, reveal_at, reveal_at_ms, count, capacity}`（**只有条数**）；解封后 `revealed:true` 并附带 `wishes[]`（含 `nickname/message` 明文）。 |

> 服务主人的 `/admin` 管理台不对部署者开放，接口不在本文档范围内。

---

## 十、开源与许可

- 本项目以 MIT License 开源，见 [`LICENSE`](LICENSE)
- Three.js r160 — MIT License（许可头保留在 `static/vendor/three.min.js` 中）
- ZCOOL XiaoWei（站酷小薇体）— SIL Open Font License 1.1
- LXGW WenKai Lite（霞鹜文楷 Lite）— SIL Open Font License 1.1

详见 `static/fonts/LICENSES.txt`。
