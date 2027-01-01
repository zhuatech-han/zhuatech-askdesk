package cn.zhuatech.askdesk;

import static cn.zhuatech.askdesk.Rules.*;

import jakarta.servlet.http.*;
import java.time.*;
import java.util.*;
import org.springframework.dao.*;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
class Api {
  final Book book;
  final JdbcTemplate db;
  final BCryptPasswordEncoder encoder;
  final String dummy;

  Api(Book book, JdbcTemplate db, BCryptPasswordEncoder encoder) {
    this.book = book;
    this.db = db;
    this.encoder = encoder;
    dummy = encoder.encode(UUID.randomUUID().toString());
  }

  User current(HttpServletRequest r) {
    var session = r.getSession(false);
    User u = book.active(session == null ? null : (User) session.getAttribute("user"), false);
    String expected = r.getHeader("X-Account");
    if (expected != null && !expected.equals(u.login())) throw new Problem(401, "登录账号已切换");
    return u;
  }

  void header(String h) {
    if (!"1".equals(h)) throw new Problem(403, "无效请求");
  }

  @PostMapping("/login")
  Object login(
      HttpServletRequest r,
      @RequestHeader(value = "X-AskDesk", defaultValue = "") String h,
      @RequestBody Map<String, String> data) {
    header(h);
    String login = field(data, "login", 32), pass = field(data, "password", 72);
    if (data.get("password").getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72)
      throw new Problem("密码长度超限");
    var users =
        db.queryForList(
            "select id,login,label,passhash,kind,revision from account where login=? and enabled=1",
            login);
    boolean valid =
        encoder.matches(
            data.get("password"),
            users.isEmpty() ? dummy : users.getFirst().get("passhash").toString());
    if (!valid || users.isEmpty() || pass.isEmpty()) {
      book.audit("访客", "登录", "账号或密码错误", "失败");
      throw new Problem(401, "账号或密码错误");
    }
    var a = users.getFirst();
    var u =
        new User(
            (int) a.get("id"),
            (String) a.get("login"),
            (String) a.get("label"),
            (String) a.get("kind"),
            (int) a.get("revision"));
    if (u.customer() != "customer".equals(data.get("mode"))) throw new Problem(403, "请使用对应的登录入口");
    if (r.getSession(false) != null) r.getSession().invalidate();
    r.getSession(true).setAttribute("user", u);
    book.audit(u.login(), "登录", u.kind(), "成功");
    return u;
  }

  @PostMapping("/logout")
  Object logout(
      HttpServletRequest r, @RequestHeader(value = "X-AskDesk", defaultValue = "") String h) {
    header(h);
    if (r.getSession(false) != null) r.getSession().invalidate();
    return Map.of("ok", true);
  }

  @GetMapping("/session")
  Object session(HttpServletRequest r) {
    var u = current(r);
    return Map.of("user", u);
  }

  @PostMapping("/command")
  Object command(
      HttpServletRequest r,
      @RequestHeader(value = "X-AskDesk", defaultValue = "") String h,
      @RequestBody Map<String, String> data) {
    header(h);
    var u = current(r);
    try {
      Object answer = book.command(u, data);
      if ("改密".equals(data.get("op"))) r.getSession().invalidate();
      return answer;
    } catch (Problem | DataAccessException e) {
      String op = Objects.toString(data.get("op"), "");
      book.audit(
          u.login(),
          op.matches("提问|补充|追问|受理|回复|评价|冻结|改密|项目|账号|已读") ? op : "请求",
          Objects.toString(data.get("id"), "").matches("[0-9]{1,9}") ? "ID " + data.get("id") : "—",
          e instanceof Problem p && p.status == 403 ? "拒绝" : "失败");
      throw e;
    }
  }

  @ExceptionHandler(Problem.class)
  ResponseEntity<?> problem(Problem p) {
    return ResponseEntity.status(p.status).body(Map.of("message", p.getMessage()));
  }

  @ExceptionHandler(DuplicateKeyException.class)
  ResponseEntity<?> duplicate() {
    return ResponseEntity.status(409).body(Map.of("message", "账号、名称或记录重复，请刷新核对"));
  }

  @ExceptionHandler(DataAccessException.class)
  ResponseEntity<?> unavailable() {
    return ResponseEntity.status(503).body(Map.of("message", "数据库繁忙，请刷新核对后重试"));
  }

  @GetMapping("/options")
  Object options(HttpServletRequest r) {
    var u = current(r);
    var rows =
        db.queryForList(
            "select id,name,days_limit,quota from project where enabled=1 order by name");
    return Map.of(
        "projects",
        rows,
        "agents",
        u.admin()
            ? db.queryForList(
                "select id,concat(label,' · ',login) as name from account where kind='agent' and enabled=1 order by label")
            : List.of());
  }

  @GetMapping("/unread")
  Object unread(HttpServletRequest r) {
    return Map.of(
        "count",
        db.queryForObject(
            "select count(*) from notice where recipient=? and seen=0",
            Integer.class,
            current(r).id()));
  }

  @GetMapping("/page")
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Object page(
      HttpServletRequest r,
      @RequestParam String kind,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "") String state) {
    User u = current(r);
    if (page < 1 || page > 100000 || q.length() > 90 || state.length() > 20)
      throw new Problem("查询条件无效");
    String own =
        u.admin() ? "" : (" where t." + (u.customer() ? "owner_id" : "handler") + "=" + u.id());
    String source =
        switch (kind) {
          case "tickets" ->
              "select t.id,t.title,t.category,t.state,a.label as agent,c.label as customer,t.used_count,t.quota,t.created,t.updated,t.due,t.reminded,t.published from ticket t join account a on t.handler=a.id join account c on t.owner_id=c.id"
                  + own;
          case "library" ->
              "select id,public_title as title,public_body as answer,published from ticket where published is not null";
          case "notices" ->
              "select n.id,n.ticket_id,t.title,n.event_name,if(n.seen=1,'已读','未读') as state,n.created from notice n join ticket t on n.ticket_id=t.id where n.recipient="
                  + u.id();
          case "stats" -> {
            u.require(!u.customer());
            yield "select min(t.id) as id,category as title,count(*) as total,sum(state='待受理') as waiting,sum(state='待回复') as pending,sum(state='已回复') as answered,sum(state='已关闭') as closed,sum(used_count) as followups,round(avg(score),1) as rating from ticket t"
                + own
                + " group by category";
          }
          case "projects" -> {
            u.require(u.admin());
            yield "select p.*,p.name as title,a.label as agent,if(p.enabled=1,'启用','停用') as state from project p join account a on p.handler=a.id";
          }
          case "accounts" -> {
            u.require(u.admin());
            yield "select id,login,label as title,kind,created,if(enabled=1,'启用','已冻结') as state from account";
          }
          case "audit" -> {
            u.require(u.admin());
            yield "select id,actor as title,action,target,result as state,created from audit";
          }
          default -> throw new Problem("列表不存在");
        };
    String search =
        switch (kind) {
          case "tickets" -> "concat_ws(' ',title,category,agent,customer,id)";
          case "library" -> "concat_ws(' ',title,answer)";
          case "audit" -> "concat_ws(' ',title,action,target)";
          case "accounts" -> "concat_ws(' ',login,title)";
          default -> "title";
        };
    String from = " from (" + source + ") records_view where locate(?," + search + ")>0";
    List<Object> args = new ArrayList<>();
    args.add(q.strip());
    if (!state.isEmpty() && !kind.matches("library|stats")) {
      from += " and state=?";
      args.add(state);
    }
    int total = db.queryForObject("select count(*)" + from, Integer.class, args.toArray());
    String order =
        kind.equals("tickets") ? "updated desc," : kind.equals("library") ? "published desc," : "";
    var rows =
        db.queryForList(
            "select *" + from + " order by " + order + "id desc limit 8 offset " + ((page - 1) * 8),
            args.toArray());
    return Map.of("total", total, "rows", rows);
  }

  @GetMapping("/thread/{id}")
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Object thread(
      HttpServletRequest r, @PathVariable int id, @RequestParam(defaultValue = "1") int page) {
    if (page < 1 || page > 100000) throw new Problem("页码错误");
    var u = current(r);
    var t = book.ticket(u, id, false);
    int count =
        db.queryForObject("select count(*) from entry where ticket_id=?", Integer.class, id);
    return Map.of(
        "ticket",
        t,
        "count",
        count,
        "time",
        now(),
        "entries",
        db.queryForList(
            "select id,actor,action,body,if(picture is null,0,1) as image,created from entry where ticket_id=? order by id desc limit 12 offset "
                + ((page - 1) * 12),
            id));
  }

  @GetMapping("/image/{id}")
  ResponseEntity<byte[]> image(HttpServletRequest r, @PathVariable int id) {
    var u = current(r);
    var rows =
        db.queryForList("select ticket_id from entry where id=? and picture is not null", id);
    if (rows.isEmpty()) throw new Problem(404, "图片不存在");
    book.ticket(u, Book.num(rows.getFirst(), "ticket_id"), false);
    return ResponseEntity.ok()
        .header("Cache-Control", "private, no-store")
        .header("Content-Type", "image/jpeg")
        .body(db.queryForObject("select picture from entry where id=?", byte[].class, id));
  }
}
