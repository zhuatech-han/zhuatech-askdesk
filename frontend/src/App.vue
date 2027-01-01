<script setup>
import { ref, computed, onMounted, nextTick } from "vue";
import { labels, roles, columns, states, fmt, value } from "./model.js";
import StatusText from "./StatusText.vue";
import RecordDrawer from "./RecordDrawer.vue";
const staff = location.pathname === "/admin.html";
const user = ref(),
  login = ref(""),
  password = ref(""),
  busy = ref(false),
  ready = ref(false),
  menu = ref(false),
  kind = ref("tickets"),
  loading = ref(false),
  error = ref(""),
  failure = ref(""),
  message = ref(""),
  rows = ref([]),
  total = ref(0),
  page = ref(1),
  q = ref(""),
  state = ref(""),
  filters = ref({}),
  unread = ref(0);
const data = ref(),
  item = ref(),
  detailError = ref(""),
  hist = ref(1),
  operation = ref(""),
  form = ref({}),
  dialog = ref(),
  invalid = ref(""),
  options = ref({ projects: [], agents: [] }),
  preview = ref(""),
  reading = ref(false);
const admin = computed(() => user.value?.kind === "admin");
const menus = computed(() => [
  "tickets",
  "notices",
  "library",
  ...(staff ? ["stats"] : []),
  ...(admin.value ? ["projects", "accounts", "audit"] : []),
]);
const title = computed(() =>
  !staff && kind.value === "tickets" ? "我的咨询" : labels[kind.value],
);
const mainAction = computed(
  () =>
    ({ tickets: staff ? "" : "提问", projects: "项目", accounts: "账号" })[
      kind.value
    ],
);
const fields = computed(() => columns[kind.value]);
const special = computed(() => ["stats", "audit"].includes(kind.value));
const t = computed(() => data.value?.ticket);
const allowed = computed(() => {
  const a = t.value;
  if (!a) return [];
  const buttons = [];
  if (staff) {
    if (a.state === "待受理") buttons.push("受理");
    if (a.state === "待回复") buttons.push("回复");
    if (admin.value && ["已回复", "已关闭"].includes(a.state))
      buttons.push(a.published ? "撤下" : "公开");
  } else {
    if (a.state === "待受理") buttons.push("补充");
    if (
      ["待回复", "已回复"].includes(a.state) &&
      a.used_count < a.quota &&
      a.deadline > data.value.time
    )
      buttons.push("追问");
    if (["已回复", "已关闭"].includes(a.state) && !a.score)
      buttons.push("评价");
  }
  return buttons;
});
let version = 0,
  detailVersion = 0;
function clear() {
  version++;
  detailVersion++;
  user.value = null;
  rows.value = [];
  data.value = null;
  item.value = null;
  form.value = {};
  preview.value = "";
  options.value = { projects: [], agents: [] };
  operation.value = "";
  password.value = "";
  message.value = "";
  failure.value = "";
  error.value = "";
  menu.value = false;
  unread.value = 0;
  loading.value = false;
}
async function api(path, body) {
  const who = user.value;
  let res;
  try {
    res = await fetch("/api/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        "X-AskDesk": "1",
        "Content-Type": "application/json",
        ...(who ? { "X-Account": who.login } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw Error(body ? "提交结果未知，请刷新核对记录" : "网络异常，请重试");
  }
  const result = await res.json().catch(() => ({}));
  if (who !== user.value) throw Error("账号已切换");
  if (!res.ok) {
    if (res.status === 401 && who) {
      clear();
      error.value = "登录已失效，请重新登录";
    }
    throw Error(
      result.message ||
        (res.status === 429 ? "操作频繁，请稍后再试" : "请求失败，请刷新核对"),
    );
  }
  return result;
}
async function refresh() {
  if (user.value)
    try {
      unread.value = (await api("unread")).count;
    } catch {
      /* Keep the last confirmed count. */
    }
}
async function enter(u) {
  if (staff === (u.kind === "customer")) {
    error.value = "请从对应入口登录";
    return;
  }
  user.value = u;
  error.value = "";
  password.value = "";
  await go("tickets");
  refresh();
}
onMounted(async () => {
  try {
    await enter((await api("session")).user);
  } catch (e) {
    if (!e.message.includes("重新登录")) error.value = e.message;
  } finally {
    ready.value = true;
  }
  setInterval(refresh, 20000);
});
async function sign() {
  busy.value = true;
  try {
    await enter(
      await api("login", {
        login: login.value,
        password: password.value,
        mode: staff ? "staff" : "customer",
      }),
    );
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
async function exit() {
  try {
    await api("logout", {});
    clear();
    login.value = "";
  } catch (e) {
    error.value = e.message;
  }
}
async function load(n = 1) {
  const v = ++version;
  loading.value = true;
  failure.value = "";
  page.value = n;
  try {
    const res = await api(
      "page?" +
        new URLSearchParams({ kind: kind.value, page: n, ...filters.value }),
    );
    if (version !== v) return;
    if (!res.rows.length && n > 1) return load(n - 1);
    rows.value = res.rows;
    total.value = res.total;
  } catch (e) {
    if (v === version) failure.value = e.message;
  } finally {
    if (v === version) loading.value = false;
  }
}
function query() {
  filters.value = { q: q.value, state: state.value };
  message.value = "";
  return load();
}
function reset() {
  q.value = "";
  state.value = "";
  return query();
}
function go(k) {
  kind.value = k;
  menu.value = false;
  error.value = "";
  window.scrollTo(0, 0);
  return reset();
}
async function show(r, n = 1) {
  const v = ++detailVersion;
  item.value = r;
  data.value = null;
  hist.value = n;
  detailError.value = "";
  if (!["tickets", "notices"].includes(kind.value)) return;
  try {
    if (r.ticket_id && r.state === "未读") {
      await api("command", { op: "已读", id: r.id });
      r.state = "已读";
      refresh();
      load(page.value);
    }
    const res = await api("thread/" + (r.ticket_id || r.id) + "?page=" + n);
    if (v === detailVersion) data.value = res;
  } catch (e) {
    if (v === detailVersion) detailError.value = e.message;
  }
}
function close() {
  detailVersion++;
  item.value = null;
  data.value = null;
}
async function edit(op, row) {
  menu.value = false;
  invalid.value = "";
  preview.value = "";
  message.value = "";
  let d = row ? { ...row } : {};
  if (op === "项目" || op === "提问") {
    try {
      options.value = await api("options");
    } catch (e) {
      error.value = e.message;
      return;
    }
    if (op === "项目" && !row)
      d = { quota: 3, days_limit: 7, hours_limit: 24, enabled: 1 };
  }
  if (t.value) d = { id: t.value.id };
  if (op === "公开") d.title = "";
  if (op === "评价") d.score = 5;
  form.value = d;
  operation.value = op;
  await nextTick();
  dialog.value?.showModal();
}
async function fileChange(e) {
  const file = e.target.files[0];
  invalid.value = "";
  preview.value = "";
  delete form.value.image;
  if (!file) return;
  if (file.size > 2097152 || !["image/png", "image/jpeg"].includes(file.type)) {
    invalid.value = "请选择 2 MB 以内的 PNG 或 JPEG 图片";
    e.target.value = "";
    return;
  }
  const reader = new FileReader();
  const original = form.value;
  reading.value = true;
  reader.onload = () => {
    if (original !== form.value) return;
    preview.value = reader.result;
    form.value.image = reader.result.split(",")[1];
  };
  reader.onloadend = () => (reading.value = false);
  reader.onerror = () => (invalid.value = "图片读取失败");
  reader.readAsDataURL(file);
}
async function submit() {
  if (busy.value || reading.value) return;
  busy.value = true;
  invalid.value = "";
  const op = operation.value;
  try {
    const res = await api("command", { ...form.value, op });
    dialog.value?.close();
    operation.value = "";
    preview.value = "";
    form.value = {};
    if (op === "改密") {
      clear();
      error.value = "密码已更新，请重新登录";
      return;
    }
    if (op === "提问") await reset();
    else await load(page.value);
    if (t.value) await show(item.value);
    else if (item.value) close();
    if (op === "提问") await show({ id: res.id, title: "问题详情" });
    message.value = "已提交";
    refresh();
  } catch (e) {
    invalid.value = e.message;
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <header class="topbar">
    <button
      v-if="user"
      class="link menu-toggle"
      aria-label="菜单"
      @click="menu = !menu"
    >
      <i class="next-icon next-icon-menu next-medium" aria-hidden="true"></i>
    </button>
    <a
      class="brand"
      href="https://www.zhuatech.cn/"
      target="_blank"
      rel="noopener"
      >知华科技<span>在线问答处理系统</span></a
    ><span class="spacer"></span>
    <template v-if="user"
      ><button class="link" @click="go('notices')">通知 {{ unread }}</button
      ><small>{{
        user.label === roles[user.kind]
          ? user.label
          : user.label + " · " + roles[user.kind]
      }}</small
      ><button class="link" @click="exit">退出</button></template
    >
    <a v-else :href="staff ? '/' : '/admin.html'">{{
      staff ? "顾客入口" : "管理入口"
    }}</a>
  </header>
  <main v-if="!user" class="login-page">
    <form v-if="ready" class="login-content" @submit.prevent="sign">
      <h1>{{ staff ? "问答管理登录" : "在线咨询登录" }}</h1>
      <label
        >账号<input
          v-model.trim="login"
          autocomplete="username"
          required
          maxlength="32"
      /></label>
      <label
        >密码<input
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
      /></label>
      <p v-if="error" role="alert">{{ error }}</p>
      <button class="primary" :disabled="busy">登录</button>
    </form>
  </main>
  <template v-else>
    <div v-if="menu" class="shade" @click="menu = false"></div>
    <nav :class="{ sidebar: true, open: menu }">
      <h2>{{ staff ? "咨询管理" : "咨询服务" }}</h2>
      <button
        v-for="k in menus"
        :key="k"
        :class="{ active: k === kind }"
        @click="go(k)"
      >
        {{ k === "tickets" && !staff ? "我的咨询" : labels[k] }}</button
      ><button @click="edit('改密')">修改密码</button>
    </nav>
    <main class="workspace">
      <div class="breadcrumb">
        <button class="link" @click="go('tickets')">工作台</button> /
        {{ title }}
      </div>
      <div class="heading">
        <h1>{{ title }}</h1>
        <button v-if="mainAction" class="primary" @click="edit(mainAction)">
          {{ mainAction === "提问" ? "我要提问" : "新建" + mainAction }}
        </button>
      </div>
      <form class="filters" @submit.prevent="query">
        <input
          v-model="q"
          maxlength="90"
          aria-label="关键词"
          :placeholder="
            kind === 'tickets' ? '问题、编号、项目或姓名' : '输入关键词'
          "
        /><select v-if="states[kind]" v-model="state" aria-label="状态">
          <option value="">全部状态</option>
          <option v-for="s in states[kind]" :key="s">{{ s }}</option></select
        ><button class="primary">查询</button
        ><button type="button" @click="reset">重置</button
        ><span class="spacer"></span
        ><button
          type="button"
          @click="
            load(page);
            refresh();
          "
        >
          刷新
        </button>
      </form>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="message" role="status">{{ message }}</p>
      <div v-if="loading" class="empty">正在加载…</div>
      <div v-else-if="failure" role="alert">
        {{ failure }} <button @click="load(page)">重试</button>
      </div>
      <div v-else-if="!rows.length" class="empty">
        {{ filters.q || filters.state ? "没有匹配的记录" : "暂无记录" }}
        <button v-if="filters.q || filters.state" class="link" @click="reset">
          清除条件
        </button>
      </div>
      <template v-else>
        <div class="desktop-record-table">
          <table>
            <thead>
              <tr>
                <th v-for="(name, key) in fields" :key="key">{{ name }}</th>
                <th v-if="!special">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.id">
                <td v-for="(name, key) in fields" :key="key">
                  <template v-if="key === 'title' && !special"
                    ><button class="link name" @click="show(r)">
                      {{ r.title }}</button
                    ><small class="code-line"
                      >{{ kind === "tickets" || r.ticket_id ? "QA-" : "#"
                      }}{{ r.ticket_id || r.id
                      }}{{
                        r.published && kind === "tickets" ? " · 已公开" : ""
                      }}</small
                    ></template
                  >
                  <template v-else-if="key === 'state'"
                    ><StatusText :text="r.state" /><small
                      v-if="r.due && r.reminded"
                      class="code-line"
                      >已催办</small
                    ></template
                  >
                  <template v-else>{{ value(r, key) }}</template>
                </td>
                <td v-if="!special">
                  <div class="row-actions">
                    <button class="link" @click="show(r)">详情</button
                    ><button
                      v-if="kind === 'projects'"
                      class="link"
                      @click="edit('项目', r)"
                    >
                      编辑</button
                    ><button
                      v-if="kind === 'accounts' && r.kind !== 'admin'"
                      class="link"
                      @click="edit(r.state === '启用' ? '冻结' : '启用', r)"
                    >
                      {{ r.state === "启用" ? "冻结" : "启用" }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="mobile-record-list">
          <article v-for="r in rows" :key="r.id">
            <div class="mobile-record-heading">
              <span class="name">{{ r.title }}</span
              ><StatusText v-if="r.state" :text="r.state" />
            </div>
            <p v-if="kind === 'tickets'">
              QA-{{ r.id }} · {{ r.category }} ·
              {{ staff ? r.customer : r.agent }}
            </p>
            <p v-else>
              <template v-for="(name, key) in fields" :key="key"
                ><span v-if="!['title', 'state'].includes(key)" class="pair"
                  >{{ name }} {{ value(r, key) }}</span
                ></template
              >
            </p>
            <div v-if="!special" class="row-actions">
              <small>{{ r.updated ? fmt(r.updated) : "#" + r.id }}</small
              ><span class="spacer"></span><button @click="show(r)">详情</button
              ><button v-if="kind === 'projects'" @click="edit('项目', r)">
                编辑</button
              ><button
                v-if="kind === 'accounts' && r.kind !== 'admin'"
                @click="edit(r.state === '启用' ? '冻结' : '启用', r)"
              >
                {{ r.state === "启用" ? "冻结" : "启用" }}
              </button>
            </div>
          </article>
        </div>
        <div class="pager">
          共 {{ total }} 条<button
            :disabled="page === 1"
            @click="load(page - 1)"
          >
            上一页</button
          >{{ page }} / {{ Math.ceil(total / 8)
          }}<button :disabled="page * 8 >= total" @click="load(page + 1)">
            下一页
          </button>
        </div>
      </template>
      <footer class="app-footer">
        上海如静知华信息科技有限公司 ·
        <a href="https://www.zhuatech.cn/">知华科技</a>
      </footer>
    </main>
    <RecordDrawer v-if="item" :title="t?.title || item.title" @close="close">
      <div v-if="detailError" role="alert">
        {{ detailError }} <button @click="show(item, hist)">重试</button>
      </div>
      <template v-else-if="t">
        <div class="detail-context">
          <span>QA-{{ t.id }} · {{ t.category }}</span
          ><StatusText :text="t.state" />
        </div>
        <div class="detail-meta">
          提问人 {{ t.customer }}　负责人 {{ t.agent }}　{{ fmt(t.created) }}
        </div>
        <div class="context">
          剩余追问 {{ t.quota - t.used_count }} / {{ t.quota }} 次　{{
            t.deadline
              ? "截止 " + fmt(t.deadline)
              : "受理后 " + t.days_limit + " 天内有效"
          }}{{ t.published ? "　已公开文字摘要" : "" }}
        </div>
        <div class="bar">
          <button
            v-for="(op, i) in allowed"
            :key="op"
            :class="{ primary: i === 0 }"
            @click="edit(op)"
          >
            {{ op }}</button
          ><button @click="show(item)">刷新记录</button>
        </div>
        <div
          v-for="e in data.entries"
          :key="e.id"
          class="entry"
          :class="{ answer: e.action === '回复' }"
        >
          <div>
            <strong>{{ e.action }}</strong> {{ e.actor }}　<small>{{
              fmt(e.created)
            }}</small>
          </div>
          <p>{{ e.body }}</p>
          <a
            v-if="e.image"
            :href="'/api/image/' + e.id"
            target="_blank"
            rel="noopener"
            ><img :src="'/api/image/' + e.id" alt="查看原图"
          /></a>
        </div>
        <div v-if="data.count > 12" class="pager">
          <button :disabled="hist <= 1" @click="show(item, hist - 1)">
            较新</button
          >{{ hist
          }}<button
            :disabled="hist * 12 >= data.count"
            @click="show(item, hist + 1)"
          >
            更早
          </button>
        </div>
      </template>
      <template v-else-if="['tickets', 'notices'].includes(kind)"
        >正在加载…</template
      >
      <p v-else-if="kind === 'library'" class="answerText">{{ item.answer }}</p>
      <template v-else
        ><button
          v-if="kind === 'projects'"
          class="primary"
          @click="edit('项目', item)"
        >
          编辑项目
        </button>
        <div class="details-grid">
          <template v-for="(name, key) in fields" :key="key"
            ><div>{{ name }}</div>
            <div>{{ value(item, key) }}</div></template
          >
        </div></template
      >
    </RecordDrawer>
    <dialog
      v-if="operation"
      ref="dialog"
      class="editor"
      aria-labelledby="form-title"
      @cancel="(busy || reading) && $event.preventDefault()"
      @close="operation = ''"
    >
      <form @submit.prevent="submit">
        <h2 id="form-title">
          {{ operation === "改密" ? "修改密码" : operation }}
        </h2>
        <div class="editor-body">
          <template v-if="operation === '项目'">
            <label
              ><span>项目名称</span
              ><input v-model.trim="form.name" required maxlength="60"
            /></label>
            <label
              ><span>负责人</span
              ><select v-model="form.handler" required>
                <option v-for="a in options.agents" :key="a.id" :value="a.id">
                  {{ a.name }}
                </option>
              </select></label
            >
            <label
              ><span>追问天数</span
              ><input
                v-model="form.days_limit"
                type="number"
                required
                min="1"
                max="365"
            /></label>
            <label
              ><span>追问次数</span
              ><input
                v-model="form.quota"
                type="number"
                required
                min="0"
                max="100"
            /></label>
            <label
              ><span>催办时限（小时）</span
              ><input
                v-model="form.hours_limit"
                type="number"
                required
                min="1"
                max="720"
            /></label>
            <label
              ><span>状态</span
              ><select v-model="form.enabled" required>
                <option :value="1">启用</option>
                <option :value="0">停用</option>
              </select></label
            >
          </template>
          <template v-if="operation === '账号'">
            <label
              ><span>姓名</span
              ><input v-model.trim="form.label" required maxlength="40"
            /></label>
            <label
              ><span>登录账号</span
              ><input
                v-model.trim="form.login"
                required
                pattern="[A-Za-z0-9_.\-]{3,32}"
                title="3 至 32 位字母、数字、点、下划线或连字符"
            /></label>
            <label
              ><span>角色</span
              ><select v-model="form.kind" required>
                <option value="customer">顾客</option>
                <option value="agent">答疑人员</option>
              </select></label
            >
          </template>
          <label v-if="operation === '改密'"
            ><span>当前密码</span
            ><input
              v-model="form.old"
              type="password"
              required
              autocomplete="current-password"
          /></label>
          <label v-if="['账号', '改密'].includes(operation)"
            ><span>新密码</span
            ><input
              v-model="form.password"
              type="password"
              minlength="10"
              required
              autocomplete="new-password"
              placeholder="至少 10 个字符"
          /></label>
          <label v-if="operation === '提问'"
            ><span>咨询项目</span
            ><select v-model="form.project_id" required>
              <option v-for="a in options.projects" :key="a.id" :value="a.id">
                {{ a.name }}
              </option>
            </select></label
          >
          <p v-if="operation === '提问' && !options.projects.length">
            暂无开放项目
          </p>
          <p v-if="operation === '项目' && !options.agents.length">
            请先在人员账号中新建答疑人员
          </p>
          <p v-if="operation === '公开'">
            仅发布下方文字。请移除个人和业务敏感信息，所有登录顾客均可浏览。
          </p>
          <p v-if="['冻结', '启用'].includes(operation)">
            {{ form.title }}（{{ form.login }}）{{
              operation === "冻结" ? "将无法继续访问系统" : "将恢复登录权限"
            }}
          </p>
          <p v-if="operation === '撤下'">
            从公开问答库移除此条文字，保留私有记录。
          </p>
          <p v-if="operation === '受理'">
            通知顾客已受理，并开始计算追问期限。
          </p>
          <label v-if="operation === '评价'"
            ><span>评分</span
            ><select v-model="form.score" required>
              <option v-for="i in 5" :key="i" :value="i">{{ i }} 分</option>
            </select></label
          >
          <label v-if="['提问', '公开'].includes(operation)"
            ><span>{{ operation === "公开" ? "公开问题" : "问题标题" }}</span
            ><input v-model.trim="form.title" required maxlength="90"
          /></label>
          <label
            v-if="
              ['提问', '补充', '追问', '回复', '评价', '公开'].includes(
                operation,
              )
            "
            ><span>{{
              operation === "公开"
                ? "公开答案"
                : operation === "评价"
                  ? "评价内容"
                  : "正文"
            }}</span
            ><textarea
              v-model="form.body"
              maxlength="2000"
              required
              rows="5"
            ></textarea>
          </label>
          <label v-if="['提问', '补充', '追问', '回复'].includes(operation)"
            ><span>图片（可选）</span
            ><input
              type="file"
              :disabled="reading"
              accept="image/jpeg,image/png"
              @change="fileChange"
          /></label>
          <img v-if="preview" :src="preview" alt="待上传预览" />
          <div v-if="invalid" role="alert">{{ invalid }}</div>
        </div>
        <div class="bar">
          <button
            type="button"
            :disabled="busy || reading"
            @click="dialog.close()"
          >
            取消</button
          ><button class="primary" :disabled="busy || reading">
            {{ operation === "评价" ? "评价并关闭" : "提交" }}
          </button>
        </div>
      </form>
    </dialog>
  </template>
</template>
