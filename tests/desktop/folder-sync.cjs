const fs = require("node:fs"),
  os = require("node:os"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const entry = path.join(root, require("../../package.json").main);
const dir = fs.mkdtempSync(os.tmpdir() + "/orbit-test-");
let sync;
const electron = {
  app: { whenReady: () => ({ then: (f) => f() }), on() {} },
  BrowserWindow: class {
    webContents = (electron.window = { setWindowOpenHandler() {}, on() {} });
    constructor(options) {
      assert.ok(fs.existsSync(options.webPreferences.preload));
    }
    loadFile(file) {
      assert.ok(fs.existsSync(path.resolve(root, file)));
    }
  },
  ipcMain: { handle: (key, f) => key === "exchange" && (sync = f) },
  dialog: { showOpenDialog: async () => ({ filePaths: [dir] }) },
};
vm.runInNewContext(fs.readFileSync(entry, "utf8"), {
  require: (id) => (id === "electron" ? electron : require(id)),
  crypto,
  __dirname: path.dirname(entry),
});
async function test() {
  const r = {
    id: crypto.randomUUID(),
    type: "task",
    scope: "Company",
    title: "Build",
    rev: 1,
  };
  await sync({ sender: electron.window }, "Company", [r]);
  assert.equal((await sync({ sender: electron.window }, "Home", [])).length, 0);
  assert.equal(
    (await sync({ sender: electron.window }, "Company", []))[0].title,
    "Build",
  );
  await sync({ sender: electron.window }, "Company", [
    { ...r, done: true, rev: 3 },
  ]);
  assert.equal(
    (await sync({ sender: electron.window }, "Company", [r]))[0].done,
    true,
  );
  await assert.rejects(
    sync({ sender: electron.window }, "Company", [{ ...r, scope: "Personal" }]),
  );
  await assert.rejects(
    sync({ sender: electron.window }, "Company", [{ ...r, type: "expense" }]),
  );
  await assert.rejects(
    sync({ sender: electron.window }, "Home", [
      { ...r, scope: "Home", sample: true },
    ]),
  );
}
test();
