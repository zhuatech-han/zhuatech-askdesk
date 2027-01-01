import { client, password, checks, pause, secret } from "./client.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const a = client(),
  c = client(),
  h = client(),
  other = client(),
  tech = client(),
  guest = client();
await guest.list("tickets", {}, 401);
await a.login();
await c.login("river", password, "customer");
await h.login("support", password);
await other.login("lake", password, "customer");
await tech.login("tech", password);
await guest.login("river", password, "staff", 403);
await guest.login("river", secret(), "customer", 401);
await c.call("command", { op: "提问" }, 403, false);
for (const kind of ["accounts", "audit", "projects", "stats"])
  await c.list(kind, {}, 403);
await h.list("accounts", {}, 403);
const { projects, agents } = await a.call("options");
const project_id = projects.find((r) => r.name === "设备使用").id;
const agent = agents.find((r) => r.name.includes("support")).id;
const d = {
  project_id,
  title: "指示灯状态怎么判断",
  body: "启动时黄灯闪了两次，是否需要重置？",
};
const image = readFileSync("public/brand/logo.jpg").toString("base64");
await h.cmd("提问", d, 403);
await c.cmd("提问", { ...d, image: "PHN2Zz4=" }, 400);
await c.cmd("提问", { ...d, body: " " }, 400);
await c.cmd("提问", { ...d, project_id: 999 }, 400);
await c.cmd("项目", {}, 403);
await a.cmd(
  "项目",
  {
    name: "设备使用",
    handler: agent,
    quota: 2,
    days_limit: 1,
    hours_limit: 3,
    enabled: 1,
  },
  409,
);
await a.cmd("冻结", { id: agent }, 409);
const { id } = await c.cmd("提问", {
  ...d,
  image,
  handler: 999,
  owner_id: 999,
});
const path = "thread/" + id;
const detail = async () => (await c.call(path)).ticket;
assert.equal((await detail()).handler, agent);
const photo = "image/" + (await h.call(path)).entries[0].id;
for (const who of [tech, other, guest]) {
  const expected = who === guest ? 401 : 403;
  await who.call(path, null, expected);
  await who.call(photo, null, expected);
}
for (const who of [a, h, c]) {
  const result = await who.call(photo);
  assert.match(result.cache, /no-store/);
  assert.equal(result.bytes[0], 255);
}
await tech.cmd("受理", { id }, 403);
await c.cmd("受理", { id }, 403);
await c.cmd("追问", { id, body: "未受理" }, 409);
await c.cmd("补充", { id, body: "补充说明：启动后转为绿灯。", image });
await h.cmd("回复", { id, body: "答复" }, 409);
await pause(800);
const parallel = async (n, fn, success) => {
  const result = await Promise.all(Array.from({ length: n }, fn));
  assert.equal(result.filter((x) => x.http === 200).length, success);
  console.log("race", success, "/", n);
};
await parallel(3, () => h.cmd("受理", { id }, [200, 409]), 1);
await c.cmd("补充", { id, body: "绕过上限" }, 409);
await a.cmd("公开", { id, body: "未回复", title: "未回复" }, 409);
await c.cmd("追问", { id, body: "使用时绿灯常亮是否正常？" });
const reply = { id, body: "启动自检完成后会亮绿灯，可以正常使用。", image };
await parallel(3, () => h.cmd("回复", reply, [200, 409]), 1);
const pub = { id, title: "设备启动自检", body: "自检结束后绿灯常亮。" };
await h.cmd("公开", pub, 403);
await a.cmd("公开", pub);
const lib = await other.list("library", { q: pub.title });
assert.equal(lib.total, 1);
assert.deepEqual(Object.keys(lib.rows[0]).sort(), [
  "answer",
  "id",
  "published",
  "title",
]);
await other.call(photo, null, 403);
await other.call(path, null, 403);
await a.cmd("撤下", { id });
assert.equal((await other.list("library", { q: pub.title })).total, 0);
await a.cmd("公开", pub);
await pause(1200);
await parallel(
  8,
  () => c.cmd("追问", { id, body: "重启后是否需要等待？" }, [200, 409]),
  2,
);
assert.equal((await detail()).used_count, 3);
assert.equal((await other.list("library", { q: pub.title })).total, 0);
await h.cmd("回复", { id, body: "等待自检完成即可。" });
assert.equal((await detail()).state, "已关闭");
await c.cmd("追问", { id, body: "已关闭" }, 409);
await c.cmd("评价", { id, body: "说明很清楚", score: 5 });
await c.cmd("评价", { id, body: "重复", score: 5 }, 409);
assert.equal((await c.call(path)).count, 9);
assert.equal((await tech.list("tickets", { q: d.title })).total, 0);
const notice = (await c.list("notices", { q: d.title })).rows[0];
assert.equal(notice.event_name, "已回复并关闭");
await other.cmd("已读", { id: notice.id }, 403);
await c.cmd("已读", { id: notice.id });
assert.equal((await h.list("notices", { q: d.title })).total, 6);
assert((await h.list("stats")).rows.length);
assert((await a.list("audit", { state: "拒绝" })).total);
await pause(850);
const uid = (await a.list("accounts", { q: "lake" })).rows[0].id;
await a.cmd("冻结", { id: uid });
await other.list("library", {}, 401);
await a.cmd("启用", { id: uid });
await other.list("library", {}, 401);
await a.list("accounts", { page: 0 }, 400);
console.log(
  "HTTP checks",
  checks,
  "private images, snapshots, routing, notices, history and roles OK",
);
