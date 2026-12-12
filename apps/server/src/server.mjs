import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
const folder = process.env.DATA_DIR || "data",
  origin = process.env.PUBLIC_URL && new URL(process.env.PUBLIC_URL).origin;
const token = () => randomBytes(24).toString("hex"),
  digest = (v) => createHash("sha256").update(v).digest("hex");
const derive = (pw, salt) =>
  promisify(scrypt)(pw, salt, 64, { N: 32768, maxmem: 64 * 1024 ** 2 });
mkdirSync(folder, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(join(folder, "orbit.sqlite"));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, salt TEXT, hash TEXT, access TEXT, admin INTEGER, disabled INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY, name TEXT, expires INTEGER);
CREATE TABLE IF NOT EXISTS invites(key TEXT PRIMARY KEY, access TEXT, admin INTEGER, expires INTEGER);
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, room TEXT, rev INTEGER, body TEXT);
CREATE INDEX IF NOT EXISTS by_room ON records(room);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, scope TEXT, actor TEXT, action TEXT, stamp INTEGER);`);
const get = (sql, ...args) => db.prepare(sql).get(...args),
  run = (sql, ...args) => db.prepare(sql).run(...args),
  all = (sql, ...args) => db.prepare(sql).all(...args);
const bootstrap = join(folder, "first-invite");
if (
  !get("SELECT 1 FROM users") &&
  (!existsSync(bootstrap) ||
    !get("SELECT 1 FROM invites WHERE admin=1 AND expires>?", Date.now()))
) {
  const code = token();
  run("DELETE FROM invites");
  run(
    "INSERT INTO invites VALUES(?,?,1,?)",
    digest(code),
    "Company,Home",
    Date.now() + 86400000,
  );
  writeFileSync(bootstrap, code + "\n", { mode: 0o600 });
}
function check(ok, message = "Invalid request", status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    fn();
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
const clients = new Map();
function session(key) {
  return get(
    "SELECT name,admin,access FROM users JOIN sessions USING(name) WHERE key=? AND expires>? AND disabled=0",
    key,
    Date.now(),
  );
}
function rooms(u) {
  return ["private:" + u.name, ...u.access.split(",")];
}
function notify(changed) {
  for (const [res, key] of clients) {
    const user = session(key);
    if (!user) {
      res.end("event: expired\ndata: {}\n\n");
      clients.delete(res);
    } else if (rooms(user).some((s) => changed.has(s)))
      res.write("data: {}\n\n");
  }
}
setInterval(() => {
  notify(new Set());
  for (const res of clients.keys()) res.write(": ping\n\n");
}, 15000).unref();
const attempts = new Map();
setInterval(() => {
  attempts.clear();
  run("DELETE FROM sessions WHERE expires<=?", Date.now());
  run("DELETE FROM invites WHERE expires<=?", Date.now());
}, 60000).unref();
function snapshot(user) {
  const scopes = user.access.split(","),
    users = all("SELECT name,access,disabled FROM users");
  const records = rooms(user).flatMap((s) =>
    all("SELECT body FROM records WHERE room=? AND body IS NOT NULL", s).map(
      (x) => JSON.parse(x.body),
    ),
  );
  for (const scope of scopes)
    for (const u of users)
      if (!u.disabled && u.access.split(",").includes(scope))
        records.push({
          scope,
          type: "member",
          title: u.name,
          id: scope + ":" + u.name,
        });
  const events = all(
    "SELECT * FROM events WHERE scope IN (?,?) ORDER BY id DESC LIMIT 30",
    scopes[0],
    scopes[1] || "",
  );
  return {
    name: user.name,
    admin: !!user.admin,
    scopes,
    records,
    events,
    users: user.admin ? users : [],
  };
}
const validDay = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
function save(user, changes) {
  check(Array.isArray(changes) && changes.length && changes.length <= 3000);
  const changed = new Set();
  transaction(() => {
    for (const r of changes) {
      check(
        r &&
          typeof r.id === "string" &&
          /^[a-f0-9-]{36}$/.test(r.id) &&
          !r.sample,
      );
      const privateRow = r.scope === "Personal",
        room = privateRow ? "private:" + user.name : r.scope;
      check(
        privateRow || user.access.split(",").includes(room),
        "Access denied",
        403,
      );
      const old = get("SELECT room,rev,body FROM records WHERE id=?", r.id);
      check(
        old
          ? old.room === room &&
              old.body &&
              old.rev === r.rev &&
              JSON.parse(old.body).type === r.type
          : !r.rev && !r.deleted,
        "This record changed. Reopen it and try again.",
        409,
      );
      check(
        [
          "project",
          "task",
          ...(privateRow
            ? ["habit", "expense", "budget", "distraction"]
            : room === "Home"
              ? ["expense"]
              : []),
        ].includes(r.type),
      );
      check(
        typeof r.title === "string" && r.title.trim() && r.title.length <= 512,
      );
      check(
        Object.values(r).every(
          (v) =>
            v === null ||
            ["string", "number", "boolean"].includes(typeof v) ||
            (Array.isArray(v) && v.every((x) => typeof x === "string")),
        ),
      );
      for (const k of ["notes", "category", "owner", "project", "kind"])
        check(r[k] == null || typeof r[k] === "string");
      if (["task", "expense", "distraction"].includes(r.type))
        check(validDay(r.date));
      const previous = old && JSON.parse(old.body);
      const member = (n) =>
        typeof n === "string" &&
        (!!get("SELECT access FROM users WHERE name=? AND disabled=0", n)
          ?.access.split(",")
          .includes(room) ||
          previous?.owner === n ||
          previous?.split?.includes(n));
      if (r.type === "task" || r.type === "distraction")
        check(Number.isInteger(r.length) && r.length > 0);
      if (r.type === "task") {
        check(
          typeof r.start === "string" &&
            /^([01]\d|2[0-3]):[0-5]\d$/.test(r.start) &&
            Number.isFinite(r.actual ?? 0),
        );
        check(privateRow || member(r.owner), "Choose a workspace member");
      }
      if (r.type === "expense" && privateRow) check(!r.split && !r.settlement);
      if (r.type === "habit")
        check(
          Array.isArray(r.days) && r.days.every(validDay) && r.symbol == null,
        );
      if (["expense", "budget"].includes(r.type))
        check(Number.isFinite(r.amount));
      if (r.type === "budget") check(typeof r.date === "string");
      if (!privateRow && r.type === "expense")
        check(
          member(r.owner) &&
            Array.isArray(r.split) &&
            r.split.length &&
            r.split.every(member) &&
            new Set(r.split).size === r.split.length &&
            r.amount < 0,
        );
      r.rev = (old?.rev || 0) + 1;
      run(
        "INSERT OR REPLACE INTO records VALUES(?,?,?,?)",
        r.id,
        room,
        r.rev,
        r.deleted ? null : JSON.stringify(r),
      );
      changed.add(room);
      if (!privateRow) {
        const verb = r.deleted
          ? "removed"
          : !old
            ? "created"
            : r.done && !JSON.parse(old.body).done
              ? "completed"
              : "updated";
        run(
          "INSERT INTO events(scope,actor,action,stamp) VALUES(?,?,?,?)",
          room,
          user.name,
          verb + " " + r.type + " “" + r.title + "”",
          Date.now(),
        );
      }
    }
  });
  notify(changed);
}
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  );
  const send = (value, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  try {
    const path = req.url.split("?")[0];
    if (path === "/health") return send({ ok: true });
    if (!path.startsWith("/api/")) {
      const file = path === "/" ? "/index.html" : path;
      check(
        /^\/(index\.html|hills\.svg|assets\/[\w.-]+\.(js|css|woff2))$/.test(
          file,
        ) && existsSync("dist" + file),
        "Missing",
        404,
      );
      res.setHeader(
        "Content-Type",
        {
          html: "text/html",
          svg: "image/svg+xml",
          js: "text/javascript",
          css: "text/css",
          woff2: "font/woff2",
        }[file.split(".").pop()],
      );
      return res.end(readFileSync("dist" + file));
    }
    if (origin && req.headers.origin)
      check(req.headers.origin === origin, "Invalid origin", 403);
    const post = req.method === "POST";
    let data = {};
    if (post) {
      check(
        req.headers["content-type"] === "application/json" &&
          req.headers.origin === (origin || "http://" + req.headers.host),
        "Invalid origin",
        403,
      );
      let size = 0,
        chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        check(size <= 4e6, "Upload too large", 413);
        chunks.push(chunk);
      }
      data = JSON.parse(Buffer.concat(chunks).toString());
    } else check(req.method === "GET");
    const key = digest(
      req.headers.cookie?.match(/(?:^|; *)orbit=([a-f0-9]{48})(?:;|$)/)?.[1] ||
        "",
    );
    const cookie = (v, seconds) =>
      res.setHeader(
        "Set-Cookie",
        "orbit=" +
          v +
          "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
          seconds +
          (origin?.startsWith("https:") ? "; Secure" : ""),
      );
    if (post && path === "/api/login") {
      const { name, password, code } = data;
      check(
        typeof name === "string" &&
          /^[\p{L}\p{N}_. -]{1,24}$/u.test(name) &&
          name === name.trim() &&
          typeof password === "string" &&
          password.length >= 10 &&
          password.length <= 256,
        "Use a valid name and a password of 10–256 characters.",
      );
      check(
        attempts.size < 100 || attempts.has(name),
        "Try again in one minute.",
        429,
      );
      const count = (attempts.get(name) || 0) + 1;
      attempts.set(name, count);
      check(
        count <= 10 && attempts.size <= 100,
        "Try again in one minute.",
        429,
      );
      let account = get("SELECT * FROM users WHERE name=?", name);
      if (code) {
        const invite = get(
          "SELECT * FROM invites WHERE key=? AND expires>?",
          digest(code),
          Date.now(),
        );
        check(
          invite && !account,
          "Invitation invalid, expired or name already taken.",
          403,
        );
        const salt = token(),
          hash = (await derive(password, salt)).toString("hex");
        transaction(() => {
          check(
            run(
              "DELETE FROM invites WHERE key=? AND expires>?",
              invite.key,
              Date.now(),
            ).changes &&
              !get("SELECT 1 FROM users WHERE lower(name)=lower(?)", name),
            "Invitation used or name taken.",
            409,
          );
          run(
            "INSERT INTO users(name,salt,hash,access,admin) VALUES(?,?,?,?,?)",
            name,
            salt,
            hash,
            invite.access,
            invite.admin,
          );
        });
        if (invite.admin && existsSync(bootstrap)) unlinkSync(bootstrap);
        notify(new Set(invite.access.split(",")));
      } else {
        const hash = await derive(password, account?.salt || token());
        check(
          account &&
            !account.disabled &&
            timingSafeEqual(hash, Buffer.from(account.hash, "hex")),
          "Incorrect name or password.",
          403,
        );
      }
      attempts.delete(name);
      const value = token();
      run(
        "INSERT INTO sessions VALUES(?,?,?)",
        digest(value),
        name,
        Date.now() + 604800000,
      );
      cookie(value, 604800);
      return send({ ok: true });
    }
    const u = session(key);
    check(u, "Please sign in.", 401);
    if (post && path === "/api/logout") {
      run("DELETE FROM sessions WHERE key=?", key);
      cookie("", 0);
      notify(new Set());
      return send({ ok: true });
    }
    if (!post && path === "/api/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "X-Accel-Buffering": "no",
      });
      clients.set(res, key);
      res.on("close", () => clients.delete(res));
      res.write("data: {}\n\n");
      return;
    }
    if (!post && path === "/api/state") return send(snapshot(u));
    check(post && data.account === u.name, "Sign in again.", 401);
    if (path === "/api/save") {
      save(u, data.changes);
      return send({ ok: true });
    }
    check(u.admin, "Administrator access required.", 403);
    if (path === "/api/invite") {
      check(["Company", "Home", "Company,Home"].includes(data.access));
      const code = token();
      run(
        "INSERT INTO invites VALUES(?,?,0,?)",
        digest(code),
        data.access,
        Date.now() + 86400000,
      );
      return send({ code });
    }
    if (path === "/api/access") {
      check(
        typeof data.name === "string" &&
          ["Company", "Home", "Company,Home", ""].includes(data.access),
      );
      check(
        run(
          "UPDATE users SET access=?, disabled=? WHERE name=? AND admin=0",
          data.access ||
            get("SELECT access FROM users WHERE name=?", data.name)?.access ||
            "",
          data.access ? 0 : 1,
          data.name,
        ).changes,
      );
      run("DELETE FROM sessions WHERE name=?", data.name);
      notify(new Set(["Company", "Home"]));
      return send({ ok: true });
    }
    send({ error: "Missing" }, 404);
  } catch (e) {
    if (!e.status && !(e instanceof SyntaxError)) console.error(e.message);
    send(
      { error: e.status ? e.message : "Unable to process request" },
      e.status || 400,
    );
  }
});
server.listen(
  Number(process.env.PORT || 3000),
  process.env.HOST || "127.0.0.1",
  () => console.log("Orbit listening on " + server.address().port),
);
