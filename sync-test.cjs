const fs = require("node:fs"),
  os = require("node:os"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
const dir = fs.mkdtempSync(os.tmpdir() + "/orbit-test-");
let sync;
const electron = {
  app: { whenReady: () => ({ then: (f) => f() }), on() {} },
  BrowserWindow: class {
    webContents = { setWindowOpenHandler() {}, on() {} };
    loadFile() {}
  },
  ipcMain: { handle: (key, f) => (sync = f) },
  dialog: { showOpenDialog: async () => ({ filePaths: [dir] }) },
};
vm.runInNewContext(fs.readFileSync("desktop.cjs", "utf8"), {
  require: (id) => (id === "electron" ? electron : require(id)),
  crypto,
  __dirname,
});
async function test() {
  const r = {
    id: crypto.randomUUID(),
    type: "task",
    scope: "Company",
    title: "Build",
    rev: 1,
  };
  await sync(null, "Company", [r]);
  assert.equal((await sync(null, "Home", [])).length, 0);
  assert.equal((await sync(null, "Company", []))[0].title, "Build");
  await sync(null, "Company", [{ ...r, done: true, rev: 3 }]);
  assert.equal((await sync(null, "Company", [r]))[0].done, true);
  await assert.rejects(sync(null, "Company", [{ ...r, scope: "Personal" }]));
  await assert.rejects(sync(null, "Company", [{ ...r, type: "expense" }]));
  await assert.rejects(
    sync(null, "Home", [{ ...r, scope: "Home", sample: true }]),
  );
}
test();
