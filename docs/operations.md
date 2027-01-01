# AskDesk 1.0.0 部署与操作

[中文首页](../README.md) · [English](../README.en.md) · [许可](../LICENSE)

## 安装与交接

在独立目录解压。准备 Node.js 24.19 和 Docker Compose v2，允许拉取 MySQL 8.4、Node、Maven、NGINX 镜像和构建依赖。在发行附件目录用 `shasum -a 256 -c SHA256SUMS` 核对自制 ZIP。进入解压后的项目根目录。

```sh
node scripts/init-env.js
docker compose up -d --build --wait --wait-timeout 300
docker compose ps
curl -fsS http://127.0.0.1:4370/api/health
```

脚本独占创建 .env，数据库和管理员分别使用随机口令。已有文件不会覆盖。端口冲突时在初始化前设置 WEB_PORT。数据库仅在 Compose 网络开放。后台 [管理入口](http://127.0.0.1:4370/admin.html)，顾客使用 [咨询入口](http://127.0.0.1:4370/)。只向管理员交接 admin 与 ADMIN_PASSWORD，首次登录修改密码。已初始化的库以库内密码为准。不同身份同时操作用独立浏览器配置或无痕窗口。

公网部署另需同源 HTTPS 反代、私有备份、访问控制和容量监控。将 COOKIE_SECURE 设为 true，再运行 docker compose up -d。代理应允许 4 MB 请求，限制来源，避免日志记录敏感内容。应用按上海时间显示，单后端内存会话闲置 8 小时失效，重启需要重新登录。升级前停写、备份并在独立环境验证迁移。不要带卷删除生产容器。

## 从分派到归档

1. 管理员进入人员账号，新增答疑人员、顾客。登录名 3 至 32 位，使用英文字母、数字、点、连字符或下划线。密码至少 10 个字符，UTF-8 最多 72 字节。通过安全方式单独交接。可冻结、启用、本人改密。冻结和改密会让旧会话失效。仍负责开放项目或未结问题时不能冻结答疑人员。
2. 咨询项目中设置名称、负责人、追问天数（1–365）、次数（0–100）、催办小时（1–720）和启停。变更只影响新问题。停用不丢历史。改派项目之前需安排原负责人处理存量。系统管理员可接手已有问题并回复。
3. 顾客点我要提问，选项目，填写标题（90 字以内）、正文（2000 字以内），可附一张 JPEG 或 PNG。单图最大 2 MiB，最长边 4096，总像素不超过 800 万。后台解码后重存为 JPEG，透明区域变白。提交后在我的咨询查看编号和处理进度。受理前可补充材料，附图规则相同。
4. 指定人员从问答处理或站内通知打开，受理后回复。管理端电脑和手机共用地址。每次提交后服务端持久化，其他设备点刷新记录。顾客可在受理后、首次回复前或已回复后继续追问。期限从首次受理起按 24 小时计算，到截止时刻即不可再追问。受理前补充不占额度，受理后追加均算追问。并发请求逐项校验，待回复时继续追问不延长原催办时限。
5. 已回复后可打 1–5 分并填写评价关单。追问额度为零、耗尽或期限届满时，未答内容保留至工作人员回复后关闭。已回复且过期由约 30 秒一次的后台任务关单。已结束问题仍可评价一次。历史倒序，每页 12 条。
6. 原始记录限本人、原负责人及管理员。管理员只可对已回复或已关闭问题填写单独的公开题目和答案。发布前人工去除身份、联系方式、订单号和机密信息。公开问答库对所有已登录用户可见，不带出原始对话、图片或客户姓名。管理员可撤下，发生新追问时系统自动撤下。已被他人保存的文字无法召回。
7. 提问、补充、追问和评价通知负责人，受理和答复通知顾客。自首次提交或已答后新一轮追问起算，未答超时每轮催办一次。未读数约 20 秒轮询，通知详情打开即标记已读。仅站内通知。项目统计按提问时项目名称分组，均分仅统计已评价问题，同名项目汇总。日志按账号、动作或对象查询，记录登录、写入结果及业务拒绝，不记录密码、图片和正文。

## 故障与备份

看到网络异常或超时，先按问题编号刷新查证。出现 401 重新登录，403 核对角色和负责人，409 刷新查状态，429 稍后重试。服务异常用 docker compose ps 和 docker compose logs --tail=100 backend 检查启动、数据库和迁移，分享前脱敏。重启数据库或后端后如出现 502，确认服务健康再重启 web。

```sh
docker compose stop web backend
node scripts/database.js backup
docker compose up -d --wait
```

保留输出的 SQL 与同名 .sha256，校验文件分开保管。备份含个人信息、图片和密码哈希，须限制访问并加密离线保存。大库恢复脚本需预留足够内存。若原实例指定 -p 或 --env-file，脚本同步设置 COMPOSE_PROJECT_NAME 和 ASK_ENV。

恢复只允许全新空库，先不启动后端。以下将 FILE 改为实际备份路径。

```sh
WEB_PORT=18801 node scripts/init-env.js .env.restore
export ASK_ENV=.env.restore COMPOSE_PROJECT_NAME=askrestore
docker compose --env-file .env.restore up -d --wait mysql
node scripts/database.js restore-new "$FILE"
docker compose --env-file .env.restore up -d --build --wait
unset ASK_ENV COMPOSE_PROJECT_NAME
```

用备份时原账号在恢复端核对记录数、图片与权限。切换前保留原库，禁止在已有业务库覆盖恢复。备份不包含环境配置和会话。

## 回归环境

在独立目录、空白数据卷运行，禁止指向已有实例。准备 Node 24.19、Chromium 环境，CI 使用同样的脚本。

```sh
npm ci
npx playwright install chromium
npm run verify
WEB_PORT=18701 node scripts/init-env.js .env.qa
docker compose -p askqa --env-file .env.qa up -d --build --wait
ASK_ENV=.env.qa CHANNEL=chromium npm test
docker compose -p askqa --env-file .env.qa stop
```

仅在一次性测试库使用样例账号。测试登录口令取临时管理员随机值的一部分，生产环境请独立设置。浏览器截图保存在 review/screens。开发时前端可在 frontend 执行 npm ci、npm run format:check、npm run lint 和 npm run build，生产镜像另提供同源 Wind。后端 Docker 构建执行 Spotless 与 JUnit。
