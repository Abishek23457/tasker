const { app, BrowserWindow, dialog, ipcMain } = require("electron"),
  path = require("node:path"),
  fs = require("node:fs");
app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 990,
    minHeight: 720,
    autoHideMenuBar: true,
    title: "Orbit",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  ipcMain.handle("connect", async (event, address) => {
    if (event.sender !== win.webContents) throw Error();
    const url = new URL(address);
    if (
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      !(
        url.protocol === "https:" ||
        (url.protocol === "http:" &&
          ["localhost", "127.0.0.1"].includes(url.hostname))
      )
    )
      throw Error();
    const remote = new BrowserWindow({
      width: 1400,
      height: 940,
      autoHideMenuBar: true,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        partition: "persist:team",
      },
    });
    remote.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    for (const action of ["will-navigate", "will-redirect"])
      remote.webContents.on(action, (e, dest) => {
        if (new URL(dest).origin !== url.origin) e.preventDefault();
      });
    try {
      await remote.loadURL(url.origin);
    } catch (e) {
      remote.close();
      throw e;
    }
  });
  ipcMain.handle("exchange", async (event, scope, records) => {
    if (event?.sender !== win.webContents) throw Error("Not local");
    if (!["Home", "Company"].includes(scope)) throw Error("Unknown space");
    const { filePaths, canceled } = await dialog.showOpenDialog(win, {
      title: "Select your shared " + scope + " folder",
      properties: ["openDirectory"],
    });
    if (canceled) return null;
    const dir = path.join(filePaths[0], "Orbit-" + scope);
    fs.mkdirSync(dir, { recursive: true });
    if (fs.lstatSync(dir).isSymbolicLink()) throw Error("Invalid folder");
    const valid = (r) =>
      r.scope === scope &&
      /^[a-f0-9-]{36}$/.test(r.id) &&
      Number.isSafeInteger(r.rev) &&
      [
        "member",
        "task",
        "project",
        ...(scope === "Home" ? ["expense"] : []),
      ].includes(r.type) &&
      typeof r.title === "string";
    const read = (f) => {
      if (fs.lstatSync(f).isSymbolicLink()) throw Error("Invalid file");
      let r = JSON.parse(fs.readFileSync(f, "utf8"));
      if (!valid(r) || path.basename(f) !== r.id + ".json")
        throw Error("Invalid record");
      return r;
    };
    for (const r of records) {
      if (!valid(r) || r.sample) throw Error("Invalid record");
      const f = path.join(dir, r.id + ".json");
      if (fs.existsSync(f) && read(f).rev >= r.rev) continue;
      const temp = f + "." + crypto.randomUUID() + ".tmp";
      fs.writeFileSync(temp, JSON.stringify(r), { flag: "wx" });
      fs.renameSync(temp, f);
    }
    return fs
      .readdirSync(dir)
      .filter((f) => /^[a-f0-9-]{36}\.json$/.test(f))
      .map((f) => read(path.join(dir, f)));
  });
  win.loadFile("dist/index.html");
});
app.on("window-all-closed", () => app.quit());
