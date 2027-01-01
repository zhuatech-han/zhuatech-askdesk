[中文](README.md) | [English](README.en.md)

# AskDesk · 知华在线问答处理系统

[知华科技 · ZhuaTech](https://www.zhuatech.cn/) · 上海如静知华信息科技有限公司 · v1.0.0 · Spring Boot 4.0.7 · Vue 3 · MySQL 8.4

顾客选择项目后提交图文问题，系统把问题交给指定人员。答疑人员在电脑或手机受理并回复，顾客在期限和次数范围内追问，处理完成后可评价并关闭。

**商业授权与定制开发** · WeChat zhuatech / zhuatech2 · [han@zhuatech.cn](mailto:han@zhuatech.cn) · [jack@zhuatech.cn](mailto:jack@zhuatech.cn) · WhatsApp [+86 17521234993](https://wa.me/8617521234993)

[部署与操作手册](docs/operations.md) · [非商用许可](LICENSE)

![问答处理](docs/images/desk1440.png)

## 私密咨询与公开答疑

原始记录和图片仅本人、指定答疑人员和管理员可见。管理员可将已答问题另行整理为脱敏文字，发布到登录用户可见的问答库。新追问会自动撤下原摘要。受理、回复、追问和超时催办均使用站内通知。未对接微信公众号、小程序、短信、支付或硬件。

![问答记录](docs/images/history.png)

## 本机启动

Node.js 24.19 · Docker Compose v2

```sh
node scripts/init-env.js
docker compose up -d --build --wait --wait-timeout 300
```

打开[管理端](http://127.0.0.1:4370/admin.html)，用 admin 和本机新生成的 .env 中的 ADMIN_PASSWORD 登录。改密后先建答疑人员和顾客，再建项目并指定负责人。在独立浏览器窗口打开[顾客端](http://127.0.0.1:4370/)。对外部署前配置 HTTPS 和安全 Cookie。

## 实测页面（虚构数据）

![咨询项目](docs/images/projects.png)

![项目统计](docs/images/stats.png)

![站内通知](docs/images/inbox.png)

| 图文提问 | 追问 | 手机回复 |
| --- | --- | --- |
| ![图文提问](docs/images/ask.png) | ![追问](docs/images/follow.png) | ![手机回复](docs/images/phone-reply.png) |

| 答复记录 | 浏览公开答案 | 手机咨询列表 |
| --- | --- | --- |
| ![答复记录](docs/images/phone-thread.png) | ![浏览公开答案](docs/images/knowledge.png) | ![手机咨询列表](docs/images/mine390.png) |

[电脑回复](docs/images/reply.png) · [公开问答库](docs/images/library.png) · [人员账号](docs/images/people.png) · [操作日志](docs/images/audit.png) · [重名校验](docs/images/conflict.png) · [重试](docs/images/retry.png) · [笔记本工作台](docs/images/desk1366.png) · [手机工作台](docs/images/desk360.png) · [顾客记录](docs/images/mine1440.png)

依据[公开功能说明](https://www.sekahui.com/introduce/wenda.php)独立开发。未进入对方登录后页面。[持续集成](.github/workflows/check.yml) · [验收脚本](test)

## 授权与联系

[问题反馈](https://github.com/zhuatech-han/zhuatech-askdesk/issues)请附版本、复现步骤和脱敏截图。贡献代码请附回归测试。安全问题请私下联系 [han@zhuatech.cn](mailto:han@zhuatech.cn)。

源码公开、非商业使用。软件按现状提供，使用条件及免责声明见 [LICENSE](LICENSE)，第三方版权与许可见 [Wind 资源说明](vendor/README.md)。界面设计流程参考 [unslop](https://github.com/heydamir/unslop)，Damir Sokolovsky（@heydamir），[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

本系统由知华科技（上海如静知华信息科技有限公司）提供公开源码学习版本，主要用于个人学习、技术研究与非商业交流。未经书面授权不得商用。企业信息化建设、中小企业数字化转型、中小企业 AI 转型、私有化部署、软件外包、软件项目外包、软件实施、FDE 外包、OPC 技术支持及深度定制开发，请访问知华科技官网 <https://www.zhuatech.cn/>，或添加微信 zhuatech、zhuatech2 咨询。

**商业授权或深度定制开发请联系知华科技**

| 微信 zhuatech | 微信 zhuatech2 |
| --- | --- |
| <img src="public/brand/wechat-zhuatech.png" width="180" alt="微信 zhuatech"> | <img src="public/brand/wechat-zhuatech2.png" width="180" alt="微信 zhuatech2"> |
