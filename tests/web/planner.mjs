import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await browser.newPage({ viewport: { width: 1360, height: 940 } });
p.setDefaultTimeout(8000);
p.on("pageerror", console.error);
const server = await (
  await import("vite")
).createServer({ server: { port: 4180, host: "127.0.0.1" } });
await server.listen();
await p.goto(server.resolvedUrls.local[0]);
await p.waitForSelector(".hero");
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: "/tmp/ui.png" });
const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click(),
  field = (name) => p.getByLabel(name, { exact: true });
await click("Company");
await click("New task");
await field("Name").fill("Ship Orbit");
await field("Assigned to").selectOption("Maya");
await field("Project").selectOption("Website redesign");
await click("Save");
await p.reload();
await click("Company");
await click("Website redesign");
await p.getByText("Ship Orbit").waitFor();
await click("Home");
assert.equal(await p.getByText("Ship Orbit").count(), 0);
await click("Add transaction");
await field("Name").fill("Rent");
await field("Amount (₹)").fill("3000");
await click("Save");
await p.getByText("Alex gets back ₹2,000").waitFor();
await click("Record repayment");
await field("Paid by").selectOption("Maya");
await p.getByLabel(/Recipient/).selectOption("Alex");
await field("Amount (₹)").fill("1000");
await click("Save");
await p.getByText("Alex gets back ₹1,000").waitFor();
await click("Finance");
assert.equal(await p.getByText("Rent").count(), 0);
await click("Import CSV");
await p.locator("[type=file]").setInputFiles({
  name: "a.csv",
  mimeType: "text/csv",
  buffer: Buffer.from("Date,Description,Amount\n2026-02-14,Tea,-25"),
});
await click("Import");
await p.getByText("Tea").waitFor();
await click("Settings");
p.once("dialog", (dialog) => dialog.accept());
await click("Clear examples");
await p.locator("nav").getByText("Today").click();
await click("New task");
await field("Name").fill("Routine");
await field("Repeat daily for (days)").fill("3");
await click("Find next free slot");
await click("Save");
await click("Start focus");
await click("Stop timer");
await click("Mark complete");
await p.getByText("100%").waitFor();
await click("Tasks");
assert.equal(await p.getByText("Routine").count(), 3);
await browser.close();
await server.close();
