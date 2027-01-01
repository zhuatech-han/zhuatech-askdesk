export const labels = {
  tickets: "问答处理",
  notices: "站内通知",
  library: "公开问答库",
  stats: "项目统计",
  projects: "咨询项目",
  accounts: "人员账号",
  audit: "操作日志",
};
export const roles = {
  agent: "答疑人员",
  customer: "顾客",
  admin: "系统管理员",
};
export const columns = {
  tickets: {
    title: "问题 / 编号",
    state: "状态",
    category: "项目",
    customer: "提问人",
    agent: "负责人",
    remaining: "剩余追问",
    updated: "最后更新",
  },
  projects: {
    title: "项目名称",
    state: "状态",
    agent: "负责人",
    days_limit: "追问天数",
    quota: "追问次数",
    hours_limit: "催办时限（小时）",
  },
  accounts: {
    title: "姓名",
    login: "登录账号",
    kind: "角色",
    state: "状态",
    created: "创建时间",
  },
  stats: {
    title: "项目",
    total: "问题数",
    waiting: "待受理",
    pending: "待回复",
    answered: "已回复",
    closed: "已关闭",
    followups: "追问数",
    rating: "平均评分",
  },
  library: { title: "问题", published: "公开时间" },
  notices: {
    title: "问题",
    event_name: "通知",
    state: "状态",
    created: "接收时间",
  },
  audit: {
    title: "操作账号",
    action: "动作",
    target: "对象",
    state: "结果",
    created: "时间",
  },
};
export const states = {
  tickets: ["待受理", "待回复", "已回复", "已关闭"],
  projects: ["启用", "停用"],
  accounts: ["启用", "已冻结"],
  audit: ["成功", "失败", "拒绝"],
  notices: ["未读", "已读"],
};
export const fmt = (v) =>
  String(v ?? "—").replace(/^(\d{4}-\d\d-\d\d)T([\d:]+).*$/, "$1 $2");
export const value = (r, k) =>
  k === "kind"
    ? roles[r.kind]
    : k === "remaining"
      ? r.quota - r.used_count + " / " + r.quota
      : fmt(r[k]);
