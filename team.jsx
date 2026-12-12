import React, { useState, useEffect, useRef } from "react";
import {
  Orbit,
  LogOut,
  Copy,
  Users,
  Radio,
  RadioTower,
  WifiOff,
} from "lucide-react";
async function api(path, data) {
  const result = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const value = await result.json();
  if (!result.ok)
    throw Object.assign(Error(value.error), { status: result.status });
  return value;
}
function Login() {
  const [join, J] = useState(false),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  return (
    <div className="signin">
      <section>
        <div className="logo">
          <Orbit size={30} />
          Orbit
        </div>
        <h1>{join ? "Join your team" : "Welcome back"}</h1>
        <p>
          {join
            ? "Your invitation is valid for one day."
            : "Sign in to your private team server."}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            B(true);
            try {
              await api("login", Object.fromEntries(new FormData(e.target)));
              location.reload();
            } catch (err) {
              E(err.message);
              B(false);
            }
          }}
        >
          <label>
            Display name
            <input
              name="name"
              autoComplete="username"
              maxLength="24"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              minLength="10"
              maxLength="256"
              autoComplete={join ? "new-password" : "current-password"}
              placeholder="At least 10 characters"
              required
            />
          </label>
          {join && (
            <label>
              Invitation code
              <input name="code" required autoComplete="off" />
            </label>
          )}
          {error && <div role="alert">{error}</div>}
          <button disabled={busy} className="primary">
            {join ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          className="link"
          onClick={() => {
            J(!join);
            E("");
          }}
        >
          {join ? "Back to sign in" : "Use an invitation"}
        </button>
      </section>
    </div>
  );
}
const choices = (
  <>
    <option value="Company">Company only</option>
    <option value="Home">Home only</option>
    <option value="Company,Home">Company and Home</option>
  </>
);
export function Account({ team }) {
  const [code, C] = useState(""),
    [message, M] = useState("");
  async function call(path, data) {
    try {
      return await api(path, { ...data, account: team.name });
    } catch (e) {
      M(e.message);
    }
  }
  return (
    <section>
      <div className="line">
        <h3>
          {team.name} · {team.admin ? "Administrator" : "Member"}
        </h3>
        <button
          onClick={async () => {
            if (await call("logout")) location.reload();
          }}
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>
      <p>
        Personal tasks and finances are visible only to you. Your shared spaces
        are {team.scopes.join(" and ")}.
      </p>
      {team.admin && (
        <>
          <h3>Invite a teammate</h3>
          <p>
            Share this website and a single-use code privately. Each code
            expires in 24 hours.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              M("");
              C(
                (await call("invite", { access: e.target.scope.value }))
                  ?.code || "",
              );
            }}
          >
            <label>
              Workspace access
              <select name="scope" onChange={() => C("")}>
                {choices}
              </select>
            </label>
            <button className="primary">
              <Users size={16} />
              Create invitation
            </button>
          </form>
          {code && (
            <div className="row wrap">
              <code>{code}</code>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(code);
                    M("Copied");
                  } catch {
                    M("Select the code to copy it.");
                  }
                }}
              >
                <Copy size={16} />
                Copy
              </button>
            </div>
          )}
          <h3>Team access</h3>
          {team.users
            .filter((u) => u.name !== team.name)
            .map((u) => (
              <div key={u.name} className="line access">
                <b>{u.name}</b>
                <select
                  aria-label={"Access for " + u.name}
                  value={u.disabled ? "" : u.access}
                  onChange={async (e) => {
                    if (
                      confirm(
                        "Change access and sign out " +
                          u.name +
                          " on every device?",
                      )
                    )
                      await call("access", {
                        name: u.name,
                        access: e.target.value,
                      });
                  }}
                >
                  {choices}
                  <option value="">Disabled</option>
                </select>
              </div>
            ))}
        </>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
export function Live({ team }) {
  const Icon = team.live ? RadioTower : WifiOff;
  return (
    <span className={"live " + (team.live ? "" : "offline")}>
      <Icon size={15} />
      {team.live ? "Live" : "Reconnecting"}
    </span>
  );
}
export function Activity({ team }) {
  return (
    <section>
      <div className="line">
        <h3>Team activity</h3>
        <Radio size={18} />
      </div>
      {team.events.length === 0 && <p>Shared changes will appear here.</p>}
      {team.events.slice(0, 8).map((e) => (
        <div className="event" key={e.id}>
          <b>{e.actor}</b> {e.action}
          <small>
            {e.scope} · {new Date(e.stamp).toLocaleString()}
          </small>
        </div>
      ))}
    </section>
  );
}
export function Team({ App }) {
  const [team, set] = useState(),
    [live, L] = useState(false),
    [error, E] = useState(""),
    [flash, F] = useState("");
  const serial = useRef(0),
    last = useRef(null);
  async function refresh() {
    const n = ++serial.current;
    try {
      const next = await api("state");
      if (n !== serial.current) return;
      if (team && team.name !== next.name) {
        location.reload();
        return;
      }
      const top = next.events[0];
      if (
        top &&
        last.current !== null &&
        top.id > last.current &&
        top.actor !== next.name
      )
        F(top.actor + " " + top.action + " · " + top.scope);
      last.current = top?.id || 0;
      set(next);
    } catch (e) {
      if (e.status === 401) set(null);
      else E("Connection lost. Reload to reconnect.");
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    if (!team) return;
    const stream = new EventSource("/api/events");
    stream.onmessage = () => {
      L(true);
      refresh();
    };
    stream.addEventListener("expired", () => location.reload());
    stream.onerror = () => {
      L(false);
      refresh();
    };
    return () => stream.close();
  }, [team?.name]);
  useEffect(() => {
    if (flash) {
      let id = setTimeout(() => F(""), 4500);
      return () => clearTimeout(id);
    }
  }, [flash]);
  async function save(changes) {
    try {
      await api("save", { changes, account: team.name });
      await refresh();
      return true;
    } catch (e) {
      if (e.status === 401) set(null);
      else {
        E("Save failed. " + e.message);
        refresh();
      }
      return false;
    }
  }
  if (team === null) return <Login />;
  return (
    <>
      {team ? (
        <App key={team.name} team={{ ...team, save, live }} />
      ) : (
        <div className="signin">Connecting to Orbit…</div>
      )}
      {(error || flash) && (
        <button
          className="toast teamnotice"
          onClick={() => {
            if (!team) location.reload();
            E("");
            F("");
          }}
        >
          {error || flash} ×
        </button>
      )}
    </>
  );
}
