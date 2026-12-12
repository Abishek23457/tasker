import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";
const folder = mkdtempSync(tmpdir() + "/team-");
async function start(port) {
  const child = spawn(process.execPath, ["apps/server/src/server.mjs"], {
    env: {
      ...process.env,
      DATA_DIR: folder,
      PORT: String(port),
      HOST: "127.0.0.1",
      PUBLIC_URL: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const [out] = await once(child.stdout, "data");
  return [child, Number(String(out).trim().split(" ").pop())];
}
let [server, port] = await start(0);
const url = "http://127.0.0.1:" + port;
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const errors = [];
  const admin = await browser.newPage(),
    member = await browser.newPage();
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const api = (p, path, data) =>
    p.evaluate(
      async ({ path, data }) => {
        const res = await fetch(
          "/api/" + path,
          data
            ? {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
              }
            : {},
        );
        return { status: res.status, data: await res.json() };
      },
      { path, data },
    );
  async function join(p, name, code) {
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e));
    await p.goto(url);
    await click(p, "Use an invitation");
    await p.getByLabel("Display name").fill(name);
    await p.getByLabel("Password").fill("test password " + name);
    await p.getByLabel("Invitation code").fill(code);
    await click(p, "Create account");
    await p.getByText("Live", { exact: true }).waitFor();
  }
  assert.equal((await fetch(url + "/api/state")).status, 401);
  await join(
    admin,
    "Alice",
    readFileSync(folder + "/first-invite", "utf8").trim(),
  );
  await click(admin, "Settings");
  await click(admin, "Create invitation");
  const code = await admin.locator("code").innerText();
  await join(member, "Bob", code);
  assert.equal(
    (
      await api(member, "login", {
        name: "Dan",
        password: "test password",
        code,
      })
    ).status,
    403,
  );
  assert.equal(
    (await api(member, "invite", { account: "Bob", access: "Home" })).status,
    403,
  );
  assert.equal(await member.locator("nav").getByText("Home").count(), 0);
  const project = (scope) => ({
    id: crypto.randomUUID(),
    scope,
    type: "project",
    title: "Private " + scope,
  });
  assert.equal(
    (
      await api(admin, "save", {
        account: "Alice",
        changes: [project("Personal"), project("Home")],
      })
    ).status,
    200,
  );
  assert.equal(
    (await api(member, "save", { account: "Bob", changes: [project("Home")] }))
      .status,
    403,
  );
  assert.ok(
    !JSON.stringify((await api(member, "state")).data).includes("Private"),
  );
  await click(admin, "Company");
  await click(admin, "New task");
  await admin.getByLabel("Name", { exact: true }).fill("Team handoff");
  await admin.getByLabel("Assigned to").selectOption("Bob");
  await click(admin, "Save");
  await member
    .locator(".schedule .title")
    .filter({ hasText: "Team handoff" })
    .waitFor();
  const task = (await api(admin, "state")).data.records.find(
    (r) => r.type === "task",
  );
  await click(member, "Mark complete");
  await admin.locator(".task .strike").waitFor();
  assert.equal(
    (await api(admin, "save", { account: "Alice", changes: [task] })).status,
    409,
  );
  assert.equal((await api(admin, "state")).data.events[0].actor, "Bob");
  server.kill();
  await once(server, "exit");
  [server] = await start(port);
  assert.ok(
    (await api(member, "state")).data.records.some(
      (r) => r.id === task.id && r.done,
    ),
  );
  await member.reload();
  await member.getByText("Live", { exact: true }).waitFor();
  assert.equal(
    (await api(admin, "access", { name: "Bob", account: "Alice", access: "" }))
      .status,
    200,
  );
  await member.getByText("Welcome back").waitFor();
  assert.equal((await api(member, "state")).status, 401);
  assert.deepEqual(errors, []);
  console.log(
    "Live updates, isolation, conflicts, restart and revocation passed",
  );
} finally {
  server.kill();
  await browser?.close();
}
