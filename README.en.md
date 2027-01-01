[中文](README.md) | [English](README.en.md)

# AskDesk · Customer questions and answers

[知华科技 · ZhuaTech](https://www.zhuatech.cn/) · 上海如静知华信息科技有限公司 · v1.0.0 · Spring Boot 4.0.7 · Vue 3 · MySQL 8.4

Customers choose a project and send a question with an optional image. The assigned agent accepts it and replies on desktop or mobile. Additional questions use the project’s time and count limits. The UI is in Chinese.

Licensing and customization · WeChat zhuatech / zhuatech2 · [han@zhuatech.cn](mailto:han@zhuatech.cn) · [jack@zhuatech.cn](mailto:jack@zhuatech.cn) · WhatsApp [+86 17521234993](https://wa.me/8617521234993)

[Operations guide in Chinese](docs/operations.md) · [Non-commercial license](LICENSE)

![Staff queue](docs/images/desk1440.png)

## What stays private

Only the customer, assigned agent and administrator can read a thread or fetch its images. An administrator may publish a separate, manually redacted text answer to signed-in users. A new follow-up withdraws it. Notifications stay inside AskDesk. WeChat, SMS, payment and hardware integrations are not included.

![Conversation history](docs/images/history.png)

## Start locally

Node.js 24.19 · Docker Compose v2

```sh
node scripts/init-env.js
docker compose up -d --build --wait --wait-timeout 300
```

Open [staff login](http://127.0.0.1:4370/admin.html) with admin and ADMIN_PASSWORD from the newly generated private .env file. Change the password, create agent and customer accounts, then assign a project to an agent. Use a separate browser profile for the [customer portal](http://127.0.0.1:4370/). Configure HTTPS and secure cookies before external access.

## Screens with fictional examples

![Project routing](docs/images/projects.png)

![Project statistics](docs/images/stats.png)

![Inbox](docs/images/inbox.png)

| Ask with an image | Follow up | Mobile reply |
| --- | --- | --- |
| ![Ask with an image](docs/images/ask.png) | ![Follow up](docs/images/follow.png) | ![Mobile reply](docs/images/phone-reply.png) |

| Mobile thread | Published answer | My questions |
| --- | --- | --- |
| ![Mobile thread](docs/images/phone-thread.png) | ![Published answer](docs/images/knowledge.png) | ![My questions](docs/images/mine390.png) |

[Desktop reply](docs/images/reply.png) · [Published Q&A](docs/images/library.png) · [Accounts](docs/images/people.png) · [Audit log](docs/images/audit.png) · [Duplicate warning](docs/images/conflict.png) · [Retry](docs/images/retry.png) · [Laptop view](docs/images/desk1366.png) · [Mobile queue](docs/images/desk360.png) · [Customer history](docs/images/mine1440.png)

Based on the [public workflow](https://www.sekahui.com/introduce/wenda.php). No access to authenticated third-party screens. See [CI](.github/workflows/check.yml) and [tests](test).

## Support and terms

Include versions, steps and sanitized screenshots in [issues](https://github.com/zhuatech-han/zhuatech-askdesk/issues). Include regression tests with contributions. Report security concerns privately to [han@zhuatech.cn](mailto:han@zhuatech.cn).

The source is available for personal study, technical research and non-commercial exchange. Commercial use, enterprise deployment and custom development require prior written authorization. Provided as is without warranty under the [ZhuaTech Non-Commercial Source License](LICENSE). [Third-party terms](vendor/README.md) remain in effect. Design process adapted from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (@heydamir), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).


| WeChat zhuatech | WeChat zhuatech2 |
| --- | --- |
| <img src="public/brand/wechat-zhuatech.png" width="180" alt="WeChat zhuatech"> | <img src="public/brand/wechat-zhuatech2.png" width="180" alt="WeChat zhuatech2"> |
