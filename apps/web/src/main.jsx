import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import * as I from "lucide-react";
import Papa from "papaparse";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { Team, Account, Live, Activity } from "./team.jsx";
const allSpaces = ["Personal", "Company", "Home"],
  icons = {
    Today: I.Sun,
    Calendar: I.CalendarDays,
    Tasks: I.CircleCheckBig,
    Habits: I.Repeat2,
    Finance: I.Wallet,
    Insights: I.ChartNoAxesColumn,
    Personal: I.UserRound,
    Company: I.Building2,
    Home: I.House,
    Settings: I.Settings2,
  };
const date = (delta = 0, from = new Date()) => {
    let d = new Date(from);
    d.setDate(d.getDate() + delta);
    return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
  },
  pad = (n) => String(n).padStart(2, "0"),
  day = (d) => new Date(d + "T12:00"),
  fmt = (d, options = { month: "short", day: "numeric" }) =>
    day(d).toLocaleDateString("en-US", options),
  uid = () => crypto.randomUUID();
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)),
  clock = (m) => pad(Math.floor(m / 60) % 24) + ":" + pad(m % 60),
  duration = (m) =>
    m >= 60
      ? Math.floor(m / 60) + "h " + (m % 60 ? (m % 60) + "m" : "")
      : m + "m",
  time = (t) =>
    (Number(t.slice(0, 2)) % 12 || 12) +
    t.slice(2) +
    (t < "12" ? " AM" : " PM");
function seed() {
  let rows = [],
    add = (type, title, scope = "Personal", extra = {}) =>
      rows.push({
        id: uid(),
        type,
        title,
        scope,
        sample: true,
        rev: 1,
        ...extra,
      });
  for (let s of allSpaces.slice(1))
    for (let n of ["Maya", "Arjun"]) add("member", n, s);
  add("project", "Website redesign", "Company");
  [
    "Morning workout",
    "Team standup",
    "Design landing page",
    "Lunch break",
    "Review project roadmap",
    "Pick up groceries",
    "Evening walk",
    "Kitchen cleanup",
    "Prepare launch notes",
  ].forEach((title, i) =>
    add("task", title, allSpaces[[0, 1, 1, 0, 1, 2, 0, 2, 1][i]], {
      date: date(),
      start: [
        "07:00",
        "09:00",
        "10:00",
        "12:30",
        "14:00",
        "17:00",
        "18:00",
        "19:30",
        "15:00",
      ][i],
      length: [45, 30, 120, 60, 60, 30, 30, 20, 45][i],
      done: i < 3,
      actual: [45, 25, 110][i] || 0,
      owner: i === 8 ? "Maya" : "Alex",
      project: [2, 4, 8].includes(i) ? "Website redesign" : "",
    }),
  );
  ["Drink water", "Read 20 minutes", "Meditate", "Go for a walk"].forEach(
    (t, i) =>
      add("habit", t, "Personal", { days: i < 2 ? [date()] : [], symbol: i }),
  );
  return rows;
}
function exportLedger(entries) {
  let csv = Papa.unparse(
    entries.map((r) => ({
      Date: r.date,
      Description: r.title,
      Amount: r.amount,
      Category: r.category || "",
    })),
    { escapeFormulae: /^[=+@\t\r]/ },
  );
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "Orbit-personal.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const online = location.protocol !== "file:" && !import.meta.env.DEV;
function Btn({ icon: Icon, children, ...props }) {
  return (
    <button type="button" {...props}>
      {Icon && <Icon size={17} />}
      {children}
    </button>
  );
}
function Avatar({ name }) {
  return <span className="avatar">{name.slice(0, 2).toUpperCase()}</span>;
}
function App({ team }) {
  const spaces = team ? ["Personal", ...team.scopes] : allSpaces;
  const [offlineRecords, set] = state(() =>
      team ? [] : JSON.parse(localStorage.records || "null") || seed(),
    ),
    records = team?.records || offlineRecords,
    [page, nav] = state("Today"),
    [d, D] = state(date()),
    [modal, M] = state(null),
    [filter, F] = state("All spaces"),
    [q, Q] = state(""),
    [collapsed, C] = state(false),
    [name, N] = state(team?.name || localStorage.profile || "Alex"),
    [now, T] = state(Date.now()),
    [timer, R] = state(() =>
      team ? null : JSON.parse(localStorage.timer || "null"),
    ),
    [notice, B] = state(""),
    [project, P] = state("All projects"),
    [month, U] = state(date().slice(0, 7));
  const rows = records.filter((r) => !r.deleted),
    today = date(),
    space = spaces.includes(page),
    scope = space ? page : "Personal",
    mine = (r) => r.scope === "Personal" || r.owner === name,
    of = (type, s) =>
      rows.filter((r) => r.type === type && (!s || s === r.scope)),
    tasks = of("task").sort((a, b) =>
      (a.date + a.start).localeCompare(b.date + b.start),
    ),
    habits = of("habit"),
    daily = tasks.filter((r) => mine(r) && r.date === d),
    done = daily.filter((r) => r.done).length,
    pct = Math.round((100 * done) / (daily.length || 1)),
    elapsed = (r) => Math.floor((now - r.at) / 1000),
    people = (s) => [
      ...new Set([name, ...of("member", s).map((r) => r.title)]),
    ],
    money = (n) =>
      "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }),
    week = Array.from({ length: 7 }, (_, i) =>
      date(i - ((day(d).getDay() + 6) % 7), day(d)),
    );
  function go(p) {
    if (innerWidth <= 950) C(false);
    nav(p);
    D(today);
    F("All spaces");
    P("All projects");
    M(null);
  }
  async function save(...changes) {
    if (team)
      return team.save(changes.map((r) => ({ ...r, id: r.id || uid() })));
    set((old) => [
      ...old.filter((a) => !changes.some((b) => a.id === b.id)),
      ...changes.map((r) => ({ ...r, id: r.id || uid(), rev: Date.now() })),
    ]);
    return true;
  }
  function edit(type, r = {}) {
    M({
      type,
      scope,
      date: d,
      start: "09:00",
      length: 30,
      owner: name,
      days: [],
      ...r,
    });
  }
  function update(ch) {
    M({ ...modal, ...ch });
  }
  function stop() {
    const r = rows.find((r) => r.id === timer.id);
    if (r)
      save({
        ...r,
        actual: (r.actual || 0) + Math.max(1, Math.round(elapsed(timer) / 60)),
      });
    R(null);
  }
  useEffect(() => {
    if (!team) localStorage.records = JSON.stringify(records);
  }, [records]);
  useEffect(() => {
    if (!team) localStorage.timer = JSON.stringify(timer);
  }, [timer]);
  useEffect(() => {
    let id = setInterval(() => T(Date.now()), 1000);
    function key(e) {
      if (e.key === "Escape") M(null);
      if (e.ctrlKey && e.key === "k") {
        e.preventDefault();
        Q("");
        M({ type: "search" });
      }
    }
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(id);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    let id = setTimeout(() => B(""), 3600);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    for (const r of tasks)
      if (
        mine(r) &&
        !r.done &&
        r.date === today &&
        r.start === new Date().toTimeString().slice(0, 5) &&
        !sessionStorage[r.id + today + r.start]
      ) {
        sessionStorage[r.id + today + r.start] = 1;
        B("Starting now • " + r.title);
        if (window.Notification && Notification.permission === "granted")
          new Notification("Orbit", { body: r.title });
      }
  }, [Math.floor(now / 60000)]);
  function check(r) {
    let h = r.type === "habit",
      on = h ? r.days.includes(d) : r.done;
    return (
      <Btn
        title={on ? "Mark incomplete" : "Mark complete"}
        className={"check " + (on ? "checked" : "")}
        onClick={() =>
          save(
            h
              ? {
                  ...r,
                  days: on ? r.days.filter((x) => x !== d) : [...r.days, d],
                }
              : { ...r, done: !on },
          )
        }
      >
        {on && <I.Check size={13} strokeWidth={3} />}
      </Btn>
    );
  }
  function task(r, showDate = false) {
    return (
      <div className="task" key={r.id}>
        <div className="times">
          {showDate && <small>{fmt(r.date)}</small>}
          {time(r.start)}
          <small>{time(clock(mins(r.start) + r.length))}</small>
        </div>
        {check(r)}
        <button
          className={"title " + (r.done ? "strike" : "")}
          onClick={() => M(r)}
        >
          {r.title}
          {!mine(r) && <small>{r.owner}</small>}
        </button>
        <span className={"tag " + r.scope}>{r.scope}</span>
        <Btn
          title={timer?.id === r.id ? "Stop timer" : "Start focus"}
          icon={timer?.id === r.id ? I.Square : I.Play}
          onClick={() => {
            if (timer) stop();
            if (timer?.id !== r.id) R({ id: r.id, at: Date.now() });
          }}
        />
        <Btn title="Task options" icon={I.Ellipsis} onClick={() => M(r)} />
      </div>
    );
  }
  const empty = (
    <p className="empty">Nothing scheduled. You have room to plan.</p>
  );
  function list(a, show = false) {
    return a.length ? a.map((r) => task(r, show)) : empty;
  }
  function arrows() {
    return (
      <div className="row">
        <Btn
          title="Previous week"
          icon={I.ChevronLeft}
          onClick={() => D(date(-7, day(d)))}
        />
        <Btn onClick={() => D(today)}>Today</Btn>
        <Btn
          title="Next week"
          icon={I.ChevronRight}
          onClick={() => D(date(7, day(d)))}
        />
      </div>
    );
  }
  function strip() {
    return (
      <div className="week">
        {week.map((x) => (
          <Btn
            key={x}
            className={d === x ? "selected" : ""}
            onClick={() => D(x)}
          >
            {fmt(x, { weekday: "short" })}
            <b>{+x.slice(-2)}</b>
          </Btn>
        ))}
      </div>
    );
  }
  function habitPanel() {
    return (
      <section>
        <div className="line">
          <h3>Daily habits</h3>
          <small>
            {habits.filter((r) => r.days.includes(d)).length} / {habits.length}
          </small>
          <Btn
            title="Add habit"
            icon={I.Plus}
            onClick={() => edit("habit", { scope: "Personal" })}
          />
        </div>
        {habits.map((r) => {
          let j = r.symbol ?? 3,
            Icon = [I.Droplets, I.BookOpen, I.Flower2, I.Footprints][j];
          return (
            <div className="habit" key={r.id}>
              <span className={"tile t" + j}>
                <Icon size={17} />
              </span>
              <button className="title" onClick={() => M(r)}>
                {r.title}
              </button>
              {check(r)}
            </div>
          );
        })}
      </section>
    );
  }
  function stat(Icon, label, value) {
    return (
      <div className="stat">
        <Icon size={16} />
        {label}
        <b>{value}</b>
      </div>
    );
  }
  function dashboard() {
    return (
      <>
        <div className="hero">
          <h1>
            Good{" "}
            {new Date().getHours() < 12
              ? "morning"
              : new Date().getHours() < 17
                ? "afternoon"
                : "evening"}
            , {name}
          </h1>
          <p>
            {done
              ? done +
                " tasks complete. " +
                (pct === 100
                  ? "Enjoy the rest of your day!"
                  : "Keep up the momentum!")
              : "One small step is enough to get started."}
          </p>
        </div>
        <div className="grid">
          <section className="schedule">
            <div className="line">
              <h3>Schedule</h3>
              <span>{fmt(d, { month: "long", year: "numeric" })}</span>
              <i />
              {arrows()}
            </div>
            {strip()}
            <div className="line sub">
              <b>
                {fmt(d, { weekday: "long", month: "short", day: "numeric" })}
              </b>
              <i />
              <I.ListFilter size={16} />
              <select
                aria-label="Filter spaces"
                value={filter}
                onChange={(e) => F(e.target.value)}
              >
                {["All spaces", ...spaces].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            {list(
              daily.filter(
                (r) => filter === "All spaces" || filter === r.scope,
              ),
            )}
            <Btn
              className="link"
              icon={I.Plus}
              onClick={() =>
                edit("task", {
                  scope: filter === "All spaces" ? "Personal" : filter,
                })
              }
            >
              Add task
            </Btn>
          </section>
          <aside>
            <section>
              <div className="line">
                <h3>Daily progress</h3>
                <Btn
                  icon={I.ArrowUpRight}
                  title="Insights"
                  onClick={() => go("Insights")}
                />
              </div>
              <div className="progress">
                <div className="ring" style={{ "--pct": pct + "%" }}>
                  <b>{pct}%</b>
                </div>
                <div>
                  {stat(I.CircleCheck, "Done", done + "/" + daily.length)}
                  {stat(
                    I.Clock3,
                    "Planned",
                    duration(daily.reduce((a, r) => a + r.length, 0)),
                  )}
                  {stat(
                    I.Timer,
                    "Tracked",
                    duration(daily.reduce((a, r) => a + (r.actual || 0), 0)),
                  )}
                </div>
              </div>
            </section>
            {habitPanel()}
            <section>
              <div className="line">
                <h3>Shared tasks</h3>
                <Btn
                  title="All assignments"
                  icon={I.ArrowUpRight}
                  onClick={() => go("Tasks")}
                />
              </div>
              {tasks
                .filter(
                  (r) => r.date === d && r.scope !== "Personal" && !r.done,
                )
                .map((r) => (
                  <div className="habit" key={r.id}>
                    <Avatar name={r.owner} />
                    <button className="title" onClick={() => M(r)}>
                      {r.title}
                      <small>
                        {r.owner} · {r.scope}
                      </small>
                    </button>
                    {check(r)}
                  </div>
                ))}
            </section>
            {team && <Activity team={team} />}
          </aside>
        </div>
      </>
    );
  }
  function finance(s) {
    let ledger = of("expense", s),
      items = ledger
        .filter((r) => !r.settlement && r.date.startsWith(month))
        .sort((a, b) => b.date.localeCompare(a.date)),
      total = (arr) => arr.reduce((n, r) => n + r.amount, 0),
      spent = -total(items.filter((r) => r.amount < 0)),
      budget = of("budget").find((r) => r.date === month);
    let balances = new Map();
    for (let r of ledger) {
      if (!r.split) continue;
      let cents = Math.round(-r.amount * 100),
        base = Math.floor(cents / r.split.length);
      function add(person, n) {
        balances.set(person, (balances.get(person) || 0) + n);
      }
      add(r.owner, cents);
      r.split.forEach((p, i) =>
        add(p, -base - (i < cents % r.split.length ? 1 : 0)),
      );
    }
    return (
      <section>
        <div className="line wrap">
          <h3>{s === "Home" ? "Household expenses" : "Private ledger"}</h3>
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && U(e.target.value)}
          />
          <i />
          {s === "Personal" && (
            <>
              <Btn icon={I.Upload} onClick={() => M({ type: "import" })}>
                Import CSV
              </Btn>
              <Btn
                disabled={!ledger.length}
                onClick={() => exportLedger(ledger)}
              >
                Export CSV
              </Btn>
              <Btn
                onClick={() =>
                  edit(
                    "budget",
                    budget || { date: month, title: "Monthly budget" },
                  )
                }
              >
                Set budget
              </Btn>
            </>
          )}
          <Btn
            className="primary"
            icon={I.Plus}
            onClick={() =>
              edit("expense", {
                kind: "Expense",
                scope: s,
                date: month === today.slice(0, 7) ? today : month + "-01",
                split: s === "Home" ? people(s) : null,
              })
            }
          >
            Add transaction
          </Btn>
        </div>
        <div className="numbers">
          {s === "Personal" && (
            <div>
              Income<b>{money(total(items.filter((r) => r.amount > 0)))}</b>
            </div>
          )}
          <div>
            Spent<b>{money(spent)}</b>
          </div>
          {s === "Personal" && (
            <>
              <div>
                Net<b>{money(total(items))}</b>
              </div>
              {budget && (
                <div>
                  Budget left<b>{money(budget.amount - spent)}</b>
                </div>
              )}
            </>
          )}
        </div>
        {balances.size > 0 && (
          <>
            <div className="line">
              <h4>All-time balances</h4>
              <Btn
                icon={I.HandCoins}
                onClick={() =>
                  edit("expense", {
                    title: "Repayment",
                    scope: "Home",
                    date: today,
                    split: [people("Home").find((p) => p !== name) || name],
                    settlement: true,
                  })
                }
              >
                Record repayment
              </Btn>
            </div>
            {[...balances].map(([p, b]) => (
              <p key={p}>
                {p} {b < 0 ? "owes" : b > 0 ? "gets back" : "is settled"}{" "}
                {b !== 0 && money(Math.abs(b) / 100)}
              </p>
            ))}
          </>
        )}
        {ledger
          .filter((r) => r.settlement && r.date.startsWith(month))
          .map((r) => (
            <button className="entry" key={r.id} onClick={() => M(r)}>
              {fmt(r.date)}
              <b>
                {r.owner} repaid {r.split[0]}
              </b>
              {money(-r.amount)}
            </button>
          ))}
        {items.map((r) => (
          <button className="entry" key={r.id} onClick={() => M(r)}>
            {fmt(r.date)}
            <b>{r.title}</b>
            {s === "Home" ? "Paid by " + r.owner : r.category}
            <strong>{money(r.amount)}</strong>
          </button>
        ))}
        {!items.length && <p>No transactions this month.</p>}
      </section>
    );
  }
  async function sync(s) {
    try {
      const incoming = await window.orbit.exchange(
        s,
        records.filter((r) => r.scope === s && !r.sample),
      );
      if (!incoming) return;
      const valid = incoming.every(
        (r) =>
          typeof r.title === "string" &&
          (r.type !== "task" ||
            (typeof r.owner === "string" &&
              /^\d\d:\d\d$/.test(r.start) &&
              Number.isInteger(r.length) &&
              /^\d{4}-\d\d-\d\d$/.test(r.date))) &&
          (r.type !== "expense" ||
            (Number.isFinite(r.amount) &&
              typeof r.date === "string" &&
              typeof r.owner === "string" &&
              Array.isArray(r.split) &&
              r.split.every((p) => typeof p === "string"))),
      );
      if (!valid) throw Error();
      set((old) => {
        let map = new Map(old.map((r) => [r.id, r]));
        for (let r of incoming) {
          let a = map.get(r.id);
          if (!a || (a.scope === s && r.rev > a.rev)) map.set(r.id, r);
        }
        return [...map.values()];
      });
      B("Synced " + s);
      M(null);
    } catch {
      B("Sync failed. Check your folder and its records.");
    }
  }
  function content() {
    if (page === "Today") return dashboard();
    if (page === "Finance") return finance("Personal");
    if (page === "Settings" && team) return <Account team={team} />;
    if (page === "Settings")
      return (
        <section>
          {window.orbit?.connect && (
            <>
              <h3>Team server</h3>
              <p>
                Open the shared workspace in a separate window. Local records
                stay on this device.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const url = e.target.server.value;
                  try {
                    await window.orbit.connect(url);
                    localStorage.server = url;
                  } catch {
                    B("Enter a trusted HTTPS server address or localhost.");
                  }
                }}
              >
                <input
                  name="server"
                  type="url"
                  placeholder="https://orbit.example.org"
                  required
                  defaultValue={localStorage.server || ""}
                />
                <button className="primary">Connect to server</button>
              </form>
            </>
          )}
          <h3>Your profile</h3>
          <p>
            Use the same unique name your teammates use to assign work to you.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              let n = e.target.profile.value.trim();
              if (!n) return;
              N(n);
              localStorage.profile = n;
              save(
                ...tasks
                  .filter(
                    (r) =>
                      r.scope === "Personal" || (r.sample && r.owner === name),
                  )
                  .map((r) => ({ ...r, owner: n })),
              );
              B("Profile saved");
            }}
          >
            <input name="profile" defaultValue={name} maxLength="24" required />
            <button className="primary">Save name</button>
          </form>
          <h3>Reminders</h3>
          <Btn
            icon={I.Bell}
            onClick={async () =>
              B(
                window.Notification &&
                  (await Notification.requestPermission()) === "granted"
                  ? "Reminders enabled while Orbit is running"
                  : "Notifications unavailable",
              )
            }
          >
            Enable desktop reminders
          </Btn>
          <h3>Example data</h3>
          <p>
            Example tasks, projects, members and habits are stored locally and
            excluded from sync.
          </p>
          <Btn
            onClick={() => {
              if (
                confirm(
                  "Remove all example records, including edited examples?",
                )
              ) {
                set(records.filter((r) => !r.sample));
                R(null);
              }
            }}
          >
            Clear examples
          </Btn>
        </section>
      );
    if (page === "Habits" || page === "Calendar")
      return (
        <>
          <section>
            <div className="line">
              <h3>{fmt(d, { month: "long", year: "numeric" })}</h3>
              {arrows()}
            </div>
            {strip()}
          </section>
          {page === "Habits" ? (
            habitPanel()
          ) : (
            <section>
              <h3>
                {fmt(d, { weekday: "long", month: "long", day: "numeric" })}
              </h3>
              {list(daily)}
            </section>
          )}
        </>
      );
    if (page === "Insights") {
      let lost = of("distraction").filter((r) => week.includes(r.date)),
        sum = lost.reduce((a, r) => a + r.length, 0);
      return (
        <section>
          <div className="line">
            <h3>
              {fmt(week[0])} – {fmt(week[6])}
            </h3>
            {arrows()}
          </div>
          <p>
            Planned time in purple, tracked time in green. Timers count toward
            the scheduled day.
          </p>
          {week.map((x) => {
            let a = tasks.filter((r) => mine(r) && r.date === x),
              m = a.reduce((n, r) => n + r.length, 0),
              t = a.reduce((n, r) => n + (r.actual || 0), 0);
            return (
              <div key={x} className="bars">
                {fmt(x)}
                <div>
                  <div style={{ width: Math.min(100, m / 6) + "%" }} />
                  <div style={{ width: Math.min(100, t / 6) + "%" }} />
                </div>
                {duration(m)} / {duration(t)}
              </div>
            );
          })}
          <div className="line">
            <h3>Distractions · {duration(sum)}</h3>
            <Btn icon={I.Plus} onClick={() => edit("distraction")}>
              Log time
            </Btn>
          </div>
          {lost.map((r) => (
            <Btn key={r.id} onClick={() => M(r)}>
              {fmt(r.date)} · {r.title} · {duration(r.length)}
            </Btn>
          ))}
          <p>
            {sum
              ? "Try a 25-minute focus block before " +
                lost.sort((a, b) => b.length - a.length)[0].title +
                " next time."
              : "Log interruptions here to see what takes time away from your plans."}
          </p>
        </section>
      );
    }
    let a = tasks.filter(
      (r) =>
        (!space || r.scope === page) &&
        (project === "All projects" || r.project === project),
    );
    return (
      <>
        {space && page !== "Personal" && (
          <section>
            <div className="line wrap">
              <h3>{page} members</h3>
              <i />
              {team ? (
                team.admin && (
                  <Btn icon={I.UserPlus} onClick={() => go("Settings")}>
                    Invite member
                  </Btn>
                )
              ) : (
                <>
                  <Btn icon={I.UserPlus} onClick={() => edit("member")}>
                    Add member
                  </Btn>
                  <Btn icon={I.RefreshCw} onClick={() => edit("sync")}>
                    Sync folder
                  </Btn>
                </>
              )}
            </div>
            <div className="row wrap">
              {people(page).map((n) => (
                <Btn
                  key={n}
                  disabled={!!team || n === name}
                  onClick={() =>
                    M(of("member", page).find((r) => r.title === n))
                  }
                >
                  <Avatar name={n} />
                  {n}
                </Btn>
              ))}
            </div>
          </section>
        )}
        <section>
          <div className="line">
            <h3>{space ? "Projects" : "All assignments"}</h3>
            {space && (
              <Btn icon={I.Plus} onClick={() => edit("project")}>
                New project
              </Btn>
            )}
          </div>
          {space && (
            <div className="row wrap">
              {["All projects", ...of("project", page).map((r) => r.title)].map(
                (n) => (
                  <Btn
                    className={project === n ? "active" : ""}
                    key={n}
                    onClick={() => P(n)}
                  >
                    {n}
                  </Btn>
                ),
              )}
              {project !== "All projects" && (
                <Btn
                  icon={I.Pencil}
                  onClick={() =>
                    M(of("project", page).find((r) => r.title === project))
                  }
                />
              )}
            </div>
          )}
          {list(a, true)}
        </section>
        {page === "Home" && finance("Home")}
      </>
    );
  }
  function dialog() {
    if (!modal) return null;
    let r = modal,
      k = r.type,
      s = r.scope;
    const field = (label, key, type = "text", props = {}) => (
      <label>
        {label}
        <input
          required
          type={type}
          value={r[key] ?? ""}
          onChange={(e) =>
            update({
              [key]:
                type === "number" && e.target.value !== ""
                  ? Number(e.target.value)
                  : e.target.value,
            })
          }
          {...props}
        />
      </label>
    );
    const select = (label, key, options) => (
      <label>
        {label}
        <select
          aria-label={label}
          value={r[key] || (key === "kind" ? options[0] : "")}
          onChange={(e) =>
            update({
              [key]: e.target.value,
              ...(key === "scope" ? { owner: name, project: "" } : {}),
            })
          }
        >
          {options.map((n) => (
            <option key={n} value={n}>
              {n || "None"}
            </option>
          ))}
        </select>
      </label>
    );
    async function submit(e) {
      e.preventDefault();
      if (k === "import") {
        if (!r.items?.length) return;
        if (!(await save(...r.items))) return;
        U(r.items[0].date.slice(0, 7));
        M(null);
        return;
      }
      if (!r.title?.trim()) return B("Enter a name");
      let item = { ...r, title: r.title.trim() };
      if (
        ["member", "project"].includes(k) &&
        of(k, s).some((x) => x.id !== r.id && x.title === item.title)
      )
        return B("Name already exists");
      if (k === "expense") {
        if (r.settlement && r.split.includes(r.owner))
          return B("Choose a different recipient");
        if (s === "Home" && !r.split.length)
          return B("Choose at least one participant");
        item.amount =
          (s === "Personal" &&
          (r.kind === "Income" || (!r.kind && r.id && r.amount > 0))
            ? 1
            : -1) * Math.abs(r.amount);
        U(item.date.slice(0, 7));
      }
      let extra = [];
      if (k === "task") {
        if (!item.actual) item.actual = 0;
        if (r.id && timer?.id === r.id) {
          item.actual =
            (item.actual || 0) + Math.max(1, Math.round(elapsed(timer) / 60));
          R(null);
        }
        for (let i = 1; i < (Number(r.repeat) || 1); i++)
          extra.push({
            ...item,
            id: uid(),
            date: date(i, day(item.date)),
            repeat: 1,
          });
      }
      if (k === "project" && r.id) {
        P(item.title);
        extra = tasks
          .filter(
            (t) =>
              t.scope === s &&
              t.project === records.find((x) => x.id === r.id)?.title,
          )
          .map((t) => ({ ...t, project: item.title }));
      }
      if (!(await save(item, ...extra))) return;
      M(null);
    }
    function importFile(f) {
      if (!f) return;
      Papa.parse(f, {
        header: true,
        skipEmptyLines: "greedy",
        transformHeader: (h) => h.trim().toLowerCase(),
        complete: ({ data, errors }) => {
          let items = data.map((x) => ({
            id: uid(),
            type: "expense",
            scope: "Personal",
            title: x.description || x.title || x.name,
            date: x.date,
            amount: Number(x.amount?.replace(/[,₹ ]/g, "")),
            category: x.category || "",
          }));
          if (
            errors.length ||
            items.some(
              (x) =>
                !x.title ||
                !Number.isFinite(x.amount) ||
                !/^\d{4}-\d\d-\d\d$/.test(x.date) ||
                date(0, day(x.date)) !== x.date,
            )
          )
            return update({
              items: [],
              msg: "Check headers, dates and amounts.",
            });
          items = items.filter(
            (t) =>
              !of("expense", "Personal").some(
                (x) =>
                  x.date === t.date &&
                  x.amount === t.amount &&
                  x.title === t.title,
              ),
          );
          update({ items, msg: items.length + " new transactions" });
        },
      });
    }
    function suggest() {
      let start = Math.max(
          mins(r.start) + 15,
          r.date <= today
            ? Math.ceil(
                (new Date().getHours() * 60 + new Date().getMinutes() + 1) / 15,
              ) * 15
            : 0,
        ),
        x = r.date < today ? today : r.date;
      for (let i = 0; i < 31; i++) {
        for (; start + r.length <= 1320; start += 15)
          if (
            !tasks.some(
              (t) =>
                t.id !== r.id &&
                t.owner === r.owner &&
                t.date === x &&
                mins(t.start) < start + r.length &&
                mins(t.start) + t.length > start,
            )
          )
            return update({ start: clock(start), date: x });
        x = date(1, day(x));
        start = 480;
      }
      B("No available slot before 10 PM");
    }
    return (
      <div
        className="shade"
        onMouseDown={(e) => e.target === e.currentTarget && M(null)}
      >
        <section className="modal">
          <div className="line">
            <h3>
              {k === "search"
                ? "Search tasks"
                : k === "sync"
                  ? "Sync " + s
                  : k === "import"
                    ? "Import CSV"
                    : (r.id ? "Edit " : "New ") +
                      (k === "expense" ? "transaction" : k)}
            </h3>
            <Btn title="Close" icon={I.X} onClick={() => M(null)} />
          </div>
          {k === "search" ? (
            <>
              <input
                autoFocus
                placeholder="Search by task, project or person"
                value={q}
                onChange={(e) => Q(e.target.value)}
              />
              {tasks
                .filter((t) =>
                  [t.title, t.project, t.owner]
                    .join(" ")
                    .toLowerCase()
                    .includes(q.toLowerCase()),
                )
                .map((t) => (
                  <Btn key={t.id} onClick={() => M(t)}>
                    {t.title} · {fmt(t.date)} · {t.scope}
                  </Btn>
                ))}
            </>
          ) : k === "sync" ? (
            <>
              <p>
                Choose the same trusted shared folder on each desktop. Everyone
                with folder access can read and edit all {s} records
                {s === "Home" ? ", including household expenses" : ""}. Examples
                and personal records stay private.
              </p>
              <p>
                Set your unique profile name first. Run sync after edits and to
                receive changes. The latest edit wins.
              </p>
              {window.orbit ? (
                <Btn className="primary" onClick={() => sync(s)}>
                  Choose folder and sync
                </Btn>
              ) : (
                <p>Folder sync requires the desktop app.</p>
              )}
            </>
          ) : (
            <form onSubmit={submit}>
              {k === "import" ? (
                <>
                  <p>
                    Use Date (YYYY-MM-DD), Description, Amount and optional
                    Category columns. Use negative numbers for expenses.
                    Matching existing entries are skipped.
                  </p>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={(e) => importFile(e.target.files[0])}
                  />
                  {r.msg}
                </>
              ) : (
                k !== "budget" &&
                field("Name", "title", "text", {
                  autoFocus: true,
                  maxLength: 100,
                  readOnly: k === "member" && !!r.id,
                })
              )}
              {k === "task" && (
                <>
                  {!r.id && select("Space", "scope", spaces)}
                  <div className="pair">
                    {select("Project", "project", [
                      ...new Set([
                        "",
                        ...of("project", s).map((x) => x.title),
                        r.project || "",
                      ]),
                    ])}
                    {s !== "Personal" &&
                      select("Assigned to", "owner", [
                        ...new Set([...people(s), r.owner]),
                      ])}
                  </div>
                  <div className="pair">
                    {field("Date", "date", "date")}
                    {field("Start", "start", "time")}
                  </div>
                  <div className="pair">
                    {field("Minutes", "length", "number", {
                      min: 1,
                      max: 1440,
                    })}
                    {r.id
                      ? field("Tracked minutes", "actual", "number", {
                          required: false,
                          min: 0,
                        })
                      : field("Repeat daily for (days)", "repeat", "number", {
                          required: false,
                          min: 1,
                          max: 365,
                          placeholder: "1",
                        })}
                  </div>
                  <Btn icon={I.CalendarClock} onClick={suggest}>
                    Find next free slot
                  </Btn>
                  {field("Notes", "notes", "text", { required: false })}
                </>
              )}
              {k === "expense" && (
                <>
                  {field("Date", "date", "date")}
                  {s === "Personal" ? (
                    <>
                      {select(
                        "Type",
                        "kind",
                        r.amount > 0
                          ? ["Income", "Expense"]
                          : ["Expense", "Income"],
                      )}
                      {field("Category", "category", "text", {
                        required: false,
                      })}
                    </>
                  ) : (
                    <>
                      {select("Paid by", "owner", [
                        ...new Set([...people(s), r.owner]),
                      ])}
                      {r.settlement ? (
                        <label>
                          Recipient
                          <select
                            value={r.split[0]}
                            onChange={(e) =>
                              update({ split: [e.target.value] })
                            }
                          >
                            {[...new Set([...people(s), ...r.split])].map(
                              (n) => (
                                <option key={n}>{n}</option>
                              ),
                            )}
                          </select>
                        </label>
                      ) : (
                        <>
                          Split equally between
                          <div className="row wrap">
                            {[...new Set([...people(s), ...r.split])].map(
                              (p) => (
                                <Btn
                                  className={
                                    r.split.includes(p) ? "active" : ""
                                  }
                                  key={p}
                                  onClick={() =>
                                    update({
                                      split: r.split.includes(p)
                                        ? r.split.filter((x) => x !== p)
                                        : [...r.split, p],
                                    })
                                  }
                                >
                                  {p}
                                </Btn>
                              ),
                            )}
                          </div>
                        </>
                      )}
                    </>
                  )}
                </>
              )}
              {["expense", "budget"].includes(k) &&
                field("Amount (₹)", "amount", "number", {
                  step: 0.01,
                  min: 0.01,
                  value: r.amount ? Math.abs(r.amount) : "",
                  onChange: (e) =>
                    update({
                      amount: Number(e.target.value),
                      kind: r.kind || (r.amount > 0 ? "Income" : "Expense"),
                    }),
                })}
              {k === "distraction" && (
                <>
                  {field("Date", "date", "date")}
                  {field("Minutes", "length", "number", { min: 1 })}
                </>
              )}
              {r.sample && (
                <small>Local example · excluded from folder sync</small>
              )}
              <div className="line">
                {r.id && (
                  <Btn
                    icon={I.Trash2}
                    onClick={() => {
                      if (confirm("Delete this record?")) {
                        save({ ...r, deleted: true });
                        if (timer?.id === r.id) R(null);
                        P("All projects");
                        M(null);
                      }
                    }}
                  >
                    Delete
                  </Btn>
                )}
                <i />
                <Btn onClick={() => M(null)}>Cancel</Btn>
                <button
                  className="primary"
                  disabled={k === "import" && !r.items?.length}
                >
                  {k === "import" ? "Import" : "Save"}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    );
  }
  function link(p) {
    return (
      <Btn
        key={p}
        icon={icons[p]}
        className={page === p ? "active" : ""}
        onClick={() => go(p)}
      >
        {p}
        {spaces.includes(p) && <em className={p} />}
      </Btn>
    );
  }
  const mainPages = Object.keys(icons).slice(0, 6);
  return (
    <div className={"shell " + (collapsed ? "compact" : "")}>
      <nav>
        <div className="logo">
          <I.Orbit size={30} strokeWidth={2.4} />
          Orbit
        </div>
        <Btn
          className="search"
          icon={I.Search}
          onClick={() => {
            Q("");
            M({ type: "search" });
          }}
        >
          Search
          <i />
          <kbd>Ctrl K</kbd>
        </Btn>
        <h5>Overview</h5>
        {mainPages.map(link)}
        <h5>Workspaces</h5>
        {spaces.map(link)}
        <i />
        {team && <Live team={team} />}
        {link("Settings")}
        <button className="profile" onClick={() => go("Settings")}>
          <Avatar name={name} />
          <b>{name}</b>
          <i />
          <I.ChevronsUpDown size={16} />
        </button>
      </nav>
      <main>
        <header>
          <Btn
            icon={I.PanelLeft}
            title="Toggle sidebar"
            onClick={() => C(!collapsed)}
          />
          <span className="divider" />
          <b>{page}</b>
          <i />
          {timer && (
            <Btn className="active" icon={I.Square} onClick={stop}>
              {rows.find((x) => x.id === timer.id)?.title} ·{" "}
              {Math.floor(elapsed(timer) / 60)}:{pad(elapsed(timer) % 60)}
            </Btn>
          )}
          <span className="date">
            <I.CalendarDays size={16} />
            {fmt(today, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </span>
          <Btn
            icon={I.Plus}
            className="primary"
            onClick={() =>
              edit("task", {
                project: project === "All projects" ? "" : project,
              })
            }
          >
            New task
          </Btn>
        </header>
        <article>{content()}</article>
      </main>
      {dialog()}
      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  online ? <Team App={App} /> : <App />,
);
