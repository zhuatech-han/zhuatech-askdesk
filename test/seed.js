import { client, password, checks, pause } from "./client.js";
const a = client(),
  c = client(),
  h = client();
await a.login();
const ids = [];
for (const [login, label, kind] of [
  ["support", "林青", "agent"],
  ["tech", "周远", "agent"],
  ["river", "陈晓禾", "customer"],
  ["lake", "许晨", "customer"],
]) {
  ids.push((await a.cmd("账号", { login, label, kind, password })).id);
}
const projects = [];
for (const [i, name] of [
  "设备使用",
  "安装调试",
  "配送进度",
  "售后维修",
  "账号服务",
  "发票申请",
  "培训安排",
  "退换申请",
  "产品选型",
  "技术支持",
].entries()) {
  projects.push(
    (
      await a.cmd("项目", {
        name,
        handler: ids[i === 9 ? 1 : 0],
        days_limit: 7,
        quota: 3,
        hours_limit: 24,
        enabled: 1,
      })
    ).id,
  );
}
await c.login("river", password, "customer");
await h.login("support", password);
const questions = [
  ["蓝牙连接需要重新配对吗", "更换手机后，原设备还需要先解除绑定吗？"],
  ["首次启动时如何设置语言", "安装完成后，如何把界面改为中文？"],
  ["可以调整到货日期吗", "周五才有人收货，能否改约配送时间？"],
  ["维修期间如何查询进度", "设备已经寄出，怎样查询维修进度？"],
  ["账号迁移后能保留记录吗", "原账号停用后能否查看之前的咨询记录？"],
  ["电子发票抬头如何更正", "提交后发现单位名称少了一个字。"],
  ["周末培训有回放吗", "周六无法参加，想了解回看方式。"],
  ["配件缺少如何申请补发", "包装里缺一根连接线，可以单独补发吗？"],
  ["户外使用应选择哪个型号", "会在户外连续使用六小时，想了解续航。"],
  ["连接后没有声音", "指示灯已亮，播放时没有声音。"],
  ["更换滤芯后如何复位", "滤芯已经装好，面板上的提醒还在。"],
  ["安装支架的孔距是多少", "安装前需要预留多大间距？"],
];
for (const [i, [title, body]] of questions.entries()) {
  await pause(210);
  const { id } = await c.cmd("提问", {
    project_id: projects[i % 10],
    title,
    body,
  });
  if (i === 9 || i % 3 === 2) continue;
  await h.cmd("受理", { id });
  if (i % 3 === 0 || i === 10) {
    await h.cmd("回复", {
      id,
      body:
        i === 10
          ? "请长按复位键三秒，等提醒灯熄灭后松开。"
          : "请在服务页选择对应设备，打开操作记录，按页面提示核对。",
    });
    if (i === 0)
      await c.cmd("评价", { id, body: "已经处理好了，谢谢。", score: 5 });
    if (i === 10)
      await a.cmd("公开", {
        id,
        title: "更换滤芯后如何清除提醒？",
        body: "长按复位键三秒，等提醒灯熄灭后松开。",
      });
  }
}
console.log("Seed HTTP checks", checks);
