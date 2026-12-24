const { chromium } = require("playwright-core"),
  fs = require("fs"),
  assert = require("node:assert/strict"),
  http = require("http"),
  path = require("path"),
  crypto = require("crypto");
const live = process.argv.includes("--live"),
  prefix = live ? "published" : "local";
// Only synthetic fixtures in a disposable browser context. Keep screenshots outside the checkout.
const output = fs.mkdtempSync(
  path.join(require("node:os").tmpdir(), "orbital-review-"),
);
console.log("Screenshots", output);
const shot = (name) => path.join(output, prefix + "-" + name + ".png");
const base = "/lab/orbital/";
const types = {
  html: "text/html",
  css: "text/css",
  mjs: "text/javascript",
  svg: "image/svg+xml",
  eph: "application/octet-stream",
};
const server = http.createServer((req, res) => {
  const file = req.url.split("?")[0].slice(base.length) || "index.html",
    type = types[file.split(".").pop()];
  if (
    !req.url.startsWith(base) ||
    !type ||
    !/^[-a-z0-9]+\.\w+$/.test(file) ||
    !fs.existsSync(file)
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": fs.statSync(file).size,
  });
  fs.createReadStream(file).pipe(res);
});
const bytes = (b) => crypto.createHash("sha256").update(b).digest("hex");
(async () => {
  const b = await chromium.launch({ channel: "chrome", headless: true });
  if (!live) await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const url = live
    ? "https://levgrav.github.io" + base
    : "http://127.0.0.1:" + server.address().port + base;

  let p;
  try {
    const ctx = await b.newContext({
      viewport: { width: 1360, height: 960 },
      timezoneId: "America/Chicago",
      locale: "en-US",
      acceptDownloads: true,
    });
    p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    const errors = [],
      requests = [];
    await p.addInitScript(() => {
      window.policyErrors = [];
      document.addEventListener("securitypolicyviolation", (e) =>
        window.policyErrors.push(e.effectiveDirective),
      );
    });
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log("page error", e.message);
    });
    p.on("request", (r) => requests.push(r.method() + " " + r.url()));
    p.on("console", (m) => {
      if (m.type() === "error") {
        console.log("console error", m.text());
        if (/Content Security Policy/i.test(m.text())) errors.push(m.text());
      }
    });
    await p.clock.setFixedTime(new Date("2026-12-01T16:00:00Z"));
    const waitForSave = (page = p) =>
      page.waitForFunction(
        () => !document.querySelector("#storage")?.hasAttribute("aria-busy"),
      );
    const tap = async (name) => {
      await p.getByRole("button", { name, exact: true }).first().click();
      await waitForSave();
    };
    const nav = p.getByRole("navigation", { name: "Orbital sections" });
    const destinations = ["Calendar", "Upcoming", "Orbits", "People", "Space"];
    const addAction = p.getByRole("button", { name: "Add event", exact: true });
    const current = async (name) => {
      assert.equal(await addAction.count(), name === "Space" ? 0 : 1);
      assert.deepEqual(
        await nav
          .locator('[aria-current="page"]')
          .evaluateAll((nodes) => nodes.map((n) => n.dataset.view)),
        [name],
      );
    };
    const tab = async (name) => {
      await nav.getByRole("button", { name, exact: true }).click();
      await current(name);
    };
    const checkNav = async (name, rail) => {
      await current(name);
      assert.equal(await p.locator("nav").count(), 1);
      assert.deepEqual(
        await nav
          .locator("button")
          .evaluateAll((nodes) => nodes.map((b) => b.dataset.view)),
        destinations,
      );
      assert.deepEqual(
        await nav.locator("span[aria-hidden=true]").allTextContents(),
        ["▦", "✦", "◎", "♥", "☉"],
      );
      const box = await nav.boundingBox(),
        main = await p.locator("main").boundingBox();
      const { width, height } = p.viewportSize();
      assert(
        box.x >= 0 &&
          box.x + box.width <= width + 1 &&
          box.y >= 0 &&
          box.y + box.height <= height + 1,
      );
      if (rail) assert(box.x + box.width < main.x);
      else {
        const dock = await p.locator(".dock").boundingBox();
        assert(Math.abs(dock.y + dock.height - height) <= 1);
      }
      const action = await addAction.boundingBox();
      assert(action.width >= 44 && action.height >= 44);
      assert(
        action.x >= 0 &&
          action.y >= 0 &&
          action.x + action.width <= width &&
          action.y + action.height <= height,
      );
      if (rail) {
        assert(
          action.y >= box.y + box.height && action.x + action.width < main.x,
        );
      } else if (width >= 608 && height <= 496) {
        assert(action.x >= box.x + box.width && action.y >= box.y);
      } else {
        assert(
          action.y + action.height < box.y &&
            Math.abs(width - action.x - action.width - 16) < 1,
        );
      }
      let end = 0;
      for (const name of destinations) {
        const button = nav.getByRole("button", { name, exact: true });
        const r = await button.boundingBox();
        assert(r.width >= 44 && r.height >= 44);
        assert((rail ? r.y : r.x) >= end - 1);
        end = rail ? r.y + r.height : r.x + r.width;
        assert(
          await button.evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth + 1 &&
              el.scrollHeight <= el.clientHeight + 1,
          ),
        );
      }
      await check();
    };
    const check = async () =>
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 1,
        ),
      );
    const shotPage = async (name) => {
      await check();
      await p.screenshot({ path: shot(name) });
    };
    const mobile = () => p.setViewportSize({ width: 390, height: 844 }),
      desktop = () => p.setViewportSize({ width: 1360, height: 960 });
    const add = async (
      name,
      date = "20251208",
      time = "12:00",
      kind = "Birthday",
      zone = "America/Chicago",
    ) => {
      await p.click("#add");
      await p.fill("[name=title]", name);
      await p.fill("[name=date]", date);
      await p.fill("[name=time]", time);
      if ((await p.inputValue("[name=zone]")) !== zone) {
        await p.click("#chooseZone");
        await p.fill("#zoneSearch", zone);
        await p.locator("#zoneList button").first().click();
        assert.equal(await p.inputValue("[name=zone]"), zone);
      }
      await p.selectOption("[name=kind]", kind);
      await tap("Save event");
      await p.waitForSelector("#editor", { state: "hidden" });
    };
    const select = async (n) => p.selectOption("#planet", n);
    const download = async (id) => {
      const [d] = await Promise.all([p.waitForEvent("download"), p.click(id)]);
      return fs.readFileSync(await d.path());
    };
    const jump = async (value) => {
      await p.fill("#jump", value);
      await p.click("#monthForm button");
    };
    const day = async (n) => p.click('[data-day="' + n + '"]');
    const row = () => p.locator("#rows .row").first();
    const names = ["Ari", "Bea", "Cora", "Drew", "Ellis"];
    await p.goto(url);
    await p.waitForSelector("nav button");
    const policy = await p
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute("content");
    assert(
      policy.includes("default-src 'none'") &&
        !policy.includes("unsafe-inline"),
    );
    assert.equal(
      await p.locator("meta[name=referrer]").getAttribute("content"),
      "no-referrer",
    );
    assert.equal(await p.locator("#entry").getAttribute("autocomplete"), "off");
    const version = (await p.innerText("main > p.sub")).match(
      /Orbital Web · v([\w.-]+)/,
    )[1];
    const entry = "app.mjs?v=" + version;
    assert.equal(await p.getAttribute('script[type="module"]', "src"), entry);
    assert(requests.includes("GET " + url + entry));
    await shotPage("welcome");
    await checkNav("Calendar", true);
    assert.equal(await p.locator("#add").count(), 1);
    assert.equal(await p.locator("header button, .empty button").count(), 0);
    assert.equal(await addAction.getAttribute("aria-haspopup"), "dialog");
    await addAction.focus();
    await p.keyboard.press("Enter");
    await p.getByRole("dialog", { name: "Add event" }).waitFor();
    await p.fill("[name=title]", "Canceled draft");
    await p.keyboard.press("Escape");
    assert.equal(await p.evaluate(() => document.activeElement.id), "add");
    await current("Calendar");
    await nav.getByRole("button", { name: "Calendar" }).focus();
    await p.keyboard.press("ArrowRight");
    await current("Calendar");
    await p.keyboard.press("Enter");
    await current("Upcoming");
    await p.keyboard.press("End");
    assert.equal(
      await p.evaluate(() => document.activeElement.dataset.view),
      "Space",
    );
    await p.keyboard.press("Home");
    await p.keyboard.press("Space");
    await current("Calendar");
    for (const [width, height, rail] of [
      [320, 640, false],
      [844, 390, false],
      [1024, 700, true],
    ]) {
      await p.setViewportSize({ width, height });
      await checkNav("Calendar", rail);
    }
    await desktop();
    await p.click("#add");
    assert.deepEqual(await p.locator("[name=kind] option").allTextContents(), [
      "Birthday",
      "Anniversary",
    ]);
    assert.equal(await p.inputValue("[name=zone]"), "America/Chicago");
    await p.fill("[name=title]", "Nova");
    await p.fill("[name=date]", "20250702");
    assert.match(await p.innerText("#zoneSummary"), /UTC−05:00/);
    await p.click("#chooseZone");
    const firstZone = p.locator("#zoneList button").first();
    assert.equal(await firstZone.getAttribute("data-zone"), "America/Chicago");
    assert.match(await firstZone.innerText(), /Browser zone.*Selected/);
    assert(
      await p
        .locator("#zoneSearch")
        .evaluate((el) => document.activeElement === el),
    );
    await p
      .locator("#zonePicker")
      .screenshot({ path: shot("time-zone-desktop") });
    const nearbyRows = p.locator("#zoneList [data-nearby]");
    assert.deepEqual(
      await nearbyRows.evaluateAll((rows) => rows.map((el) => el.dataset.zone)),
      ["America/Indiana/Indianapolis", "America/Denver", "America/Phoenix"],
    );
    await mobile();
    await shotPage("nearby-mobile");
    await desktop();
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("ArrowDown");
    assert.equal(
      await p.evaluate(() => document.activeElement.dataset.zone),
      "America/Indiana/Indianapolis",
    );
    await p.keyboard.press("ArrowUp");
    assert.equal(
      await p.evaluate(() => document.activeElement.dataset.zone),
      "America/Chicago",
    );
    await p.keyboard.press("ArrowUp");
    await p.fill("#zoneSearch", "PST");
    assert.equal(await p.locator("#zoneList h3").count(), 0);
    assert.match(
      await firstZone.innerText(),
      /Los Angeles, California, United States/,
    );
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    assert.equal(await p.inputValue("[name=zone]"), "America/Los_Angeles");
    assert.match(await p.innerText("#zoneSummary"), /UTC−07:00/);
    await p.fill("[name=date]", "20250102");
    assert.match(await p.innerText("#zoneSummary"), /UTC−08:00/);
    await mobile();
    await p.click("#chooseZone");
    assert.equal(await nearbyRows.count(), 3);
    assert.equal(
      await p.locator('#zoneList [data-zone="America/Los_Angeles"]').count(),
      1,
    );
    await nearbyRows.first().click();
    assert.equal(
      await p.inputValue("[name=zone]"),
      "America/Indiana/Indianapolis",
    );
    await p.click("#chooseZone");
    await p.locator('#zoneList [data-zone="America/Los_Angeles"]').click();
    await p.click("#chooseZone");
    await p.fill("#zoneSearch", "no such place 42");
    assert.equal(await p.locator("#zoneList button").count(), 0);
    await p.keyboard.press("Escape");
    assert.equal(await p.inputValue("[name=zone]"), "America/Los_Angeles");
    await p.click("#chooseZone");
    await p.fill("#zoneSearch", "Australia");
    assert.match(await firstZone.innerText(), /Adelaide, South Australia/);
    await shotPage("time-zone-mobile");
    await p.fill("#zoneSearch", "GMT+5:45");
    await firstZone.click();
    assert.equal(await p.inputValue("[name=zone]"), "Asia/Kathmandu");
    await p.click("#editor [data-close]");
    await desktop();
    assert.deepEqual(
      await p.evaluate(() => localStorage.getItem("orbital.web.v1")),
      null,
    );
    for (const [i, name] of names.entries())
      await add(
        name,
        "20251208",
        "12:00",
        i === 1 ? "Anniversary" : "Birthday",
      );
    console.log(
      "Year window",
      await p.locator("#rows .row").count(),
      "rows. Mercury for Ari",
      await p
        .locator(".row")
        .filter({ hasText: /Ari.*Mercury/s })
        .count(),
    );
    assert.equal(
      await p
        .locator(".row")
        .filter({ hasText: /Ari.*Mercury/s })
        .count(),
      4,
    );
    assert.equal(
      await p
        .locator(".row")
        .filter({ hasText: /Neptune/ })
        .count(),
      0,
    );
    await p.reload();
    await p.waitForSelector(".grid");
    await tab("People");
    assert.equal(await p.locator("[data-edit]").count(), 5);
    await p.locator("[data-edit]").first().click();
    await p.fill("[name=title]", "Aria");
    await tap("Save event");
    await p.reload();
    await tab("People");
    assert.match(await p.locator("#view").innerText(), /Aria/);
    await add("Remove me", "00040229", "00:00", "Anniversary", "UTC");
    await tab("People");
    await p
      .locator(".row")
      .filter({ hasText: "Remove me" })
      .locator("[data-edit]")
      .click();
    p.once("dialog", (d) => d.accept());
    await p.click("#remove");
    assert.equal(await p.locator("[data-edit]").count(), 5);
    await add(
      "Independence Day",
      "17760704",
      "",
      "Anniversary",
      "America/New_York",
    );
    await add("Dawn", "00010101", "", "Anniversary", "UTC");
    await add("Voyager", "20000229", "07:15");
    await tab("Calendar");
    await select("2");
    await jump("0002-01");
    console.log("early month", await p.locator(".panel h2").innerText());
    assert.match(await p.locator(".panel h2").innerText(), /January 2$/);
    await jump("0001-01");
    assert(await p.locator("#prev").isDisabled());
    await jump("9999-12");
    assert(await p.locator("#next").isDisabled());
    await jump("2026-07");
    await day(3);
    assert.match(await p.locator("#rows").innerText(), /Independence Day/);
    await p.click("#today");
    await day(8);
    assert.equal(await p.locator("#rows .row").count(), 5);
    assert.equal(await p.locator('[data-day="8"] i').count(), 3);
    assert.match(await p.locator('[data-day="8"]').innerText(), /\+2/);
    console.log("overlap", await p.locator("#count").innerText());
    await p.evaluate(() => scrollTo(0, 0));
    await shotPage("desktop-calendar");
    await mobile();
    await shotPage("mobile-calendar");
    await p.screenshot({ path: shot("mobile-calendar-full"), fullPage: true });
    await checkNav("Calendar", false);
    await p.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    const lastControl = await p.locator("summary").boundingBox();
    assert(
      lastControl.y + lastControl.height <= (await addAction.boundingBox()).y,
    );
    const bottom = await p.evaluate(() => scrollY);
    assert(bottom > 0);
    await addAction.click();
    assert.equal(await p.inputValue("[name=title]"), "");
    await p.click("#editor [data-close]");
    await current("Calendar");
    assert.equal(await p.evaluate(() => scrollY), bottom);
    console.log(
      "Add event placement, keyboard activation, dismissal and focus restoration passed",
    );
    await tab("Upcoming");
    assert.equal(await p.evaluate(() => scrollY), 0);
    await tab("Calendar");
    assert.equal(await p.locator("#rows .row").count(), 5);
    console.log(
      "Responsive navigation, keyboard activation, scroll clearance and selection passed",
    );
    await p.selectOption("#person", { label: "Aria" });
    await day(8);
    assert.equal(await p.locator("#rows .row").count(), 1);
    await row().click();
    assert.equal(await p.locator("[data-extra]").count(), 4);
    const ics = (await download("#ics")).toString();
    assert(
      ics.includes("DTSTART:20261208T180000Z") && ics.includes("TRIGGER:-P1D"),
    );
    await p.fill('[data-name="0"]', "Luna");
    await p.fill("#message", "May your next orbit be full of joy!");
    await p.check('[data-extra="1"]');
    await p.fill('[data-name="1"]', "Nova");
    await p.check("#include");
    const joint = await p.locator("canvas").getAttribute("aria-label");
    assert(
      joint.includes("Luna") &&
        joint.includes("Nova") &&
        joint.includes("anniversary") &&
        !joint.includes("Cora") &&
        !joint.includes("2026"),
    );
    const hash = await p
      .locator("canvas")
      .evaluate((el) => el.toDataURL().split(",")[1]);
    const saved = await download("#png");
    assert.equal(bytes(saved), bytes(Buffer.from(hash, "base64")));
    fs.writeFileSync(shot("joint-png"), saved);
    await desktop();
    await p.setViewportSize({ width: 1360, height: 1230 });
    await p.locator("#info").evaluate((el) => (el.scrollTop = 0));
    await p.locator("#info").screenshot({ path: shot("desktop-joint") });
    await p.fill(
      '[data-name="1"]',
      "An extremely long fictional name that spans lines",
    );
    assert(await p.locator("#png").isEnabled());
    await p.fill('[data-name="1"]', "");
    assert(await p.locator("#png").isDisabled());
    await p.click("#info [data-close]");
    await desktop();
    await tab("Orbits");
    await select("");
    assert.equal(await p.locator("#rows .row").count(), 8);
    assert.equal(await p.locator(".frequency").count(), 8);
    await p.selectOption("#person", { label: "Voyager" });
    await p.evaluate(() => scrollTo(0, 0));
    await shotPage("desktop-progress");
    await p.locator(".row").filter({ hasText: "Mars" }).click();
    await p.fill('[data-name="0"]', "Mira");
    assert.equal(await p.locator("[data-extra]").count(), 0);
    await p.setViewportSize({ width: 1360, height: 1060 });
    await p.locator("#info").screenshot({ path: shot("desktop-single") });
    await mobile();
    await p.locator("#info").evaluate((el) => (el.scrollTop = 0));
    await shotPage("mobile-single");
    const single = await download("#png");
    fs.writeFileSync(shot("single-png"), single);
    assert(!(await p.locator("#include").isChecked()));
    await p.click("#info [data-close]");
    await tab("Upcoming");
    await select("custom");
    await p.click('[data-p="0"]');
    assert.equal(
      await p.locator(".row").filter({ hasText: "Mercury" }).count(),
      0,
    );
    await select("");
    await p.selectOption("#person", { label: "All events" });
    await p.setViewportSize({ width: 320, height: 780 });
    await check();
    await mobile();
    assert.equal(requests.filter((s) => s.includes("eph")).length, 0);
    let started = Date.now();
    await p.selectOption("#mode", "jpl");
    await waitForSave();
    await p.waitForSelector("#rows .row", { timeout: 90000 });
    console.log("JPL first render ms", Date.now() - started);
    assert.match(await p.locator("#rows").innerText(), /Mean estimate/);
    assert.match(await p.locator("#rows").innerText(), /JPL DE440/);
    await p.selectOption("#person", { label: "Independence Day" });
    await select("2");
    await p.click("#compare");
    assert.match(
      await p.locator("#aligned").innerText(),
      /Earth #251.*Jul 3, 2027/,
    );
    assert.match(
      await p.locator("#physical").innerText(),
      /Earth #251.*Jul 8, 2027/,
    );
    await shotPage("mobile-compare");
    await p.click("#methods [data-close]");
    console.log("Independence", await p.locator("#rows").innerText());
    await row().click();
    assert.match(await p.locator("#info").innerText(), /1776-07-04/);
    await p.click("#info [data-close]");
    await tab("Calendar");
    await jump("2026-07");
    assert.equal(await p.locator(".grid i").count(), 1);
    await tab("Space");
    await p.waitForSelector(".space [data-planet]");
    assert.equal(await p.locator(".trail").count(), 8);
    const getPath = () => p.locator(".trail").first().getAttribute("points");
    const trail = await getPath();
    await p.selectOption("#mode", "calendar");
    await waitForSave();
    assert.equal(await getPath(), trail);
    await p.click("#birth");
    assert.equal(await p.locator(".trail").count(), 0);
    assert.match(await p.locator("#view").innerText(), /1776/);
    await p.click("#now");
    await p.selectOption("#mapEvent", { label: "Voyager" });
    await shotPage("mobile-space");
    await desktop();
    await p.selectOption("#scale", "1");
    assert.equal(await p.locator("#paths polyline").count(), 16);
    await p.click("#plus");
    await p.click("#plus");
    assert.match(await p.locator("#distance").innerText(), /2.7/);
    const transform = () => p.locator("#paths").getAttribute("transform");
    const before = await transform();
    await tab("Space");
    assert.equal(await transform(), before);
    const bbox = await p.locator(".space").boundingBox();
    await p.mouse.move(bbox.x + 90, bbox.y + 180);
    await p.mouse.down();
    await p.mouse.move(bbox.x + 120, bbox.y + 190, { steps: 5 });
    await p.mouse.up();
    assert.notEqual(await transform(), before);
    await p.click("#reset");
    await shotPage("desktop-space");
    const cdp = await ctx.newCDPSession(p);
    await cdp.send("Emulation.setTouchEmulationEnabled", {
      enabled: true,
      maxTouchPoints: 2,
    });
    const centerX = bbox.x + bbox.width / 2,
      centerY = bbox.y + bbox.height / 2;
    const touch = (type, span) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: span
          ? [
              { id: 1, x: centerX - span, y: centerY },
              { id: 2, x: centerX + span, y: centerY },
            ]
          : [],
      });
    await touch("touchStart", 50);
    await touch("touchMove", 100);
    await touch("touchEnd", 0);
    await p.waitForFunction(() =>
      document.querySelector("#distance").textContent.includes("2.0×"),
    );
    await cdp.detach();
    await p.click("#reset");
    await p.selectOption("#mapEvent", { label: "Dawn" });
    assert.equal(await p.locator(".trail").count(), 0);
    await p.click("#birth");
    assert.match(await p.locator("#view").innerText(), /No positions/);
    await p.click("#now");
    await p.fill("#mapdate", "1550-01-01");
    assert.equal(await p.locator("[data-planet]").count(), 8);
    await tab("People");
    await p.selectOption("#mode", "jpl");
    await waitForSave();
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem("orbital.web.v1")).mode === "jpl",
    );
    await p.reload();
    await p.waitForSelector(".grid", { timeout: 120000 });
    assert.equal(await p.inputValue("#mode"), "jpl");
    assert(
      requests.every(
        (s) =>
          (s.startsWith("GET " + url) &&
            /^(?:app\.css|(?:app|core|model|space|catalog|art|portrait|card|assets|exports|storage|zones|zone-data)\.mjs)$/.test(
              s.slice(("GET " + url).length).split("?")[0],
            ) &&
            s.endsWith("?v=" + version) &&
            s.indexOf("?") === s.lastIndexOf("?")) ||
          (s.startsWith("GET " + url) && !/[?#]/.test(s)),
      ),
    );
    console.log(
      "Unique requests",
      new Set(requests).size,
      "all static same-origin GETs",
    );
    const fixture = (id, title, date = "2025-12-08", kind = "Birthday") => ({
      id,
      title,
      kind,
      date,
      time: "12:00",
      zone: "America/Chicago",
    });
    const collisions = [
      fixture("a", "Finley"),
      fixture("g", "Milo"),
      fixture("b", "Orion", "2026-09-11", "Anniversary"),
      ...Array.from({ length: 15 }, (_, i) =>
        fixture("fixture" + i, "Star " + i, "2025-12-16"),
      ),
      fixture("c", "Lyra", "2008-12-12"),
      fixture("d", "Lumen", "2009-12-12"),
      fixture("e", "Juniper", "2019-12-12"),
      fixture("f", "Venus Club", "2000-12-24", "Other event"),
      fixture("d2", "🎂 <B> ✨", "0001-01-01"),
    ];
    const seed = async (events) => {
      await p.evaluate(
        (events) =>
          localStorage.setItem(
            "orbital.web.v1",
            JSON.stringify({ mode: "calendar", events }),
          ),
        events,
      );
      await p.reload();
      await p.waitForSelector(".grid");
    };

    // An upgrade from the original two-field storage shape must keep all events
    // and enable exactly the eight original planets, without fetching Horizons.
    const samples = [
      fixture("nova", "Nova", "2023-10-01"),
      fixture("mira", "Mira", "2023-10-01", "Anniversary"),
      fixture("past", "History", "1776-07-04", "Anniversary"),
    ];
    await seed(samples);
    assert.equal(await p.locator("#planet option").count(), 10);
    assert(!requests.some((s) => s.includes("horizons.eph")));
    await p.click("#bodies");
    assert.equal(await p.locator("[data-body]:checked").count(), 8);
    const picker = p.locator("#bodyPicker");
    assert.equal(await picker.locator(".pick svg").count(), 18);
    assert.doesNotMatch(
      await picker.innerText(),
      /axial tilt|tilt not shown|retrograde/i,
    );
    const leans = await picker
      .locator(".pick svg > g[transform]")
      .evaluateAll((nodes) =>
        nodes.map((n) => parseFloat(n.getAttribute("transform").slice(7))),
      );
    assert.deepEqual(
      leans.slice(0, 8),
      [-0.034, 177.4, -23.4, 25.2, 3.1, -26.7, 97.8, -28.3],
    );
    assert.equal(
      await picker
        .locator(".pick svg path[stroke-width='1.8']")
        .evaluateAll(
          (nodes) => new Set(nodes.map((n) => n.getAttribute("d"))).size,
        ),
      18,
    );
    await p.check('[data-group="1"]');
    await p.check('[data-group="2"]');
    await p.setViewportSize({ width: 1360, height: 1160 });
    await p
      .locator("#bodyPicker")
      .screenshot({ path: shot("catalog-desktop") });
    await p.click("#applyBodies");
    await waitForSave();
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("orbital.web.v1")).bodies?.length ===
        18,
    );
    await p.reload();
    await p.waitForSelector(".grid");
    assert.equal(await p.locator("#planet option").count(), 20);
    assert.deepEqual(
      await p.evaluate(
        () => JSON.parse(localStorage.getItem("orbital.web.v1")).events,
      ),
      samples,
    );
    // Check the SVG itself, including the ring, the current marker, the original
    // position and the angular trail. Measure in viewBox units at reset zoom.
    const checkRings = async (expected) => {
      const measured = await p.evaluate(() => {
        const radius = (node) => {
          const { e, f } = node.transform.baseVal.getItem(0).matrix;
          return Math.hypot(e - 500, f - 500);
        };
        const originals = document.querySelectorAll("#markers > circle");
        const paths = document.querySelectorAll("#paths > g");
        return [...document.querySelectorAll("#markers [data-planet]")].map(
          (node, i) => {
            const ring = paths[i].querySelector("circle").r.baseVal.value;
            const points = paths[i].querySelector("polyline.trail")?.points;
            return {
              id: +node.dataset.planet,
              marker: radius(node),
              original: radius(originals[i]),
              ring,
              trail: points
                ? Array.from(points, (q) => Math.hypot(q.x, q.y))
                : [],
            };
          },
        );
      });
      assert.equal(measured.length, expected.length);
      for (const m of measured) {
        const slot = expected.indexOf(m.id) + 1;
        assert(slot > 0 && m.trail.length > 0);
        const r = (445 * slot) / expected.length;
        for (const value of [m.marker, m.original, m.ring, ...m.trail]) {
          assert(Math.abs(value - r) < 0.001, "wrong radius for body " + m.id);
        }
      }
      await check();
    };
    const allRings = [
      0, 1, 2, 3, 14, 8, 16, 15, 4, 5, 13, 6, 17, 7, 9, 10, 11, 12,
    ];
    await tab("Space");
    await p.waitForSelector("[data-planet]", { timeout: 120000 });
    await p.selectOption("#mapEvent", { label: "Nova" });
    await p.click("#now");
    await p.selectOption("#scale", "0");
    await p.selectOption("#focus", "8");
    await checkRings(allRings);
    assert.match(await p.innerText("#distance"), /Ring 6 of 18/);
    await p.locator("#view").screenshot({ path: shot("schematic-all") });
    await p.selectOption("#mode", "jpl");
    await waitForSave();
    await checkRings(allRings);
    await p.selectOption("#scale", "1");
    assert.equal(await p.locator("#paths circle").count(), 0);
    assert.equal(await p.locator("#paths polyline:not(.trail)").count(), 18);
    assert.doesNotMatch(await p.innerText("#distance"), /Ring/);
    await p.selectOption("#scale", "0");
    await mobile();
    await p.click("#bodies");
    for (const i of [0, 1, 2]) await p.uncheck('[data-group="' + i + '"]');
    for (const i of [3, 4, 8]) await p.check('[data-body="' + i + '"]');
    await p.click("#applyBodies");
    await waitForSave();
    await checkRings([3, 8, 4]);
    assert.match(await p.innerText("#distance"), /Ring 2 of 3/);
    await p.screenshot({ path: shot("schematic-ceres"), fullPage: true });
    await p.selectOption("#mode", "calendar");
    await waitForSave();
    await checkRings([3, 8, 4]);
    await desktop();
    await p.click("#bodies");
    for (const i of [0, 1, 2]) await p.check('[data-group="' + i + '"]');
    await p.click("#applyBodies");
    await waitForSave();
    await checkRings(allRings);
    console.log(
      "Rendered schematic rings, markers, origins and trails passed in both modes",
    );
    await tab("Orbits");
    await p.selectOption("#person", { label: "Nova" });
    assert.equal(await p.locator(".frequency").count(), 18);
    for (const title of ["Encke", "Pluto", "Swift–Tuttle"]) {
      await p.locator("#rows .row").filter({ hasText: title }).first().click();
      const card = await download("#png");
      assert.equal(card.readUInt32BE(16), 1080);
      assert.match(
        await p.locator("canvas").getAttribute("aria-label"),
        new RegExp(title),
      );
      if (title === "Encke") {
        assert((await download("#ics")).toString().includes("Encke"));
        await p.locator("[data-extra]").first().check();
        await p.locator("#info").screenshot({ path: shot("comet-joint") });
      }
      await p.click("#info [data-close]");
    }
    await mobile();
    await p.click("#bodies");
    await p.uncheck('[data-group="0"]');
    await p.uncheck('[data-group="1"]');
    await p.uncheck('[data-group="2"]');
    assert(await p.isDisabled("#applyBodies"));
    for (const i of [8, 13, 14]) await p.check('[data-body="' + i + '"]');
    await p.locator('[data-group="2"]').scrollIntoViewIfNeeded();
    await shotPage("catalog-mobile");
    await p.click("#applyBodies");
    await waitForSave();
    await tab("Upcoming");
    assert.equal(await p.locator("#rows .row").count(), 1);
    assert.match(await row().innerText(), /Encke/);
    await p.selectOption("#person", { label: "All events" });
    await tab("Calendar");
    await jump("2027-01");
    const overlapping = await p
      .locator(".grid button.has")
      .filter({ has: p.locator("i:nth-child(2)") })
      .first();
    await overlapping.click();
    assert.equal(await p.locator("#rows .row").count(), 2);
    await tab("Orbits");
    await p.selectOption("#mode", "jpl");
    await waitForSave();
    await p.waitForSelector(".frequency", { timeout: 120000 });
    assert.equal(await p.locator(".frequency").count(), 3);
    assert.match(await p.locator("#rows").innerText(), /Horizons estimate/);
    assert.match(await p.locator("#rows").innerText(), /Mean estimate/);
    await p.selectOption("#person", { label: "Nova" });
    await p.evaluate(() => scrollTo(0, 0));
    await p.screenshot({ path: shot("small-progress"), fullPage: true });
    await tab("Space");
    assert.equal(await p.locator("[data-planet]").count(), 3);
    await p.selectOption("#focus", "13");
    await p.selectOption("#scale", "1");
    await p.screenshot({ path: shot("small-space"), fullPage: true });
    await p.selectOption("#mapEvent", { label: "History" });
    await p.click("#birth");
    assert.equal(await p.locator("[data-planet]").count(), 1);
    assert.match(await p.locator("#view").innerText(), /Outside coverage/);
    await p.click("#now");
    await p.click("#bodies");
    await p.click("#planetsOnly");
    await p.click("#applyBodies");
    await waitForSave();
    assert.equal(await p.locator("[data-planet]").count(), 8);
    console.log(
      "Catalog opt-in, persistence, filtered overlap, cards, ICS, Space coverage and reset passed",
    );
    await desktop();
    const legacy = {
      ...fixture("kept", "Founding", "1776-07-04", "Other event"),
      time: "09:15",
      zone: "US/Eastern",
    };
    await seed([legacy]);
    await tab("People");
    await p.locator("[data-edit]").first().click();
    assert.equal(await p.inputValue("[name=kind]"), "Anniversary");
    assert.equal(await p.inputValue("[name=zone]"), legacy.zone);
    assert.match(await p.innerText("#zoneWhen"), /Approximate/);
    await p.click("#chooseZone");
    assert.equal(await firstZone.getAttribute("data-zone"), "America/Chicago");
    assert.match(await p.innerText('[data-zone="US/Eastern"]'), /Selected/);
    await p.click("#zonePicker [data-close]");
    await p.click("#editor [data-close]");
    const savedEvents = () =>
      p.evaluate(
        () => JSON.parse(localStorage.getItem("orbital.web.v1")).events,
      );
    assert.deepEqual(await savedEvents(), [legacy]);
    await p.locator("[data-edit]").first().click();
    await p.fill("[name=title]", "Founding day");
    await tap("Save event");
    await p.reload();
    await p.waitForSelector(".grid");
    assert.deepEqual(await savedEvents(), [
      { ...legacy, title: "Founding day", kind: "Anniversary" },
    ]);
    await seed(collisions);
    await mobile();
    await select("2");
    await day(8);
    const dots = async (n) =>
      p.locator('[data-day="' + n + '"] i').evaluateAll((is) =>
        is.map((i) => ({
          color: i.style.background,
          x: i.getBoundingClientRect().left,
        })),
      );
    const two = await dots(8);
    assert.equal(two.length, 2);
    assert(two[0].color === two[1].color && two[1].x - two[0].x >= 8);
    assert.equal((await dots(12)).length, 3);
    assert.equal((await dots(16)).length, 3);
    assert.match(await p.locator('[data-day="16"]').innerText(), /\+12/);
    await p.mouse.move(0, 0);
    await p.evaluate(() => {
      scrollTo(0, 0);
      document.activeElement.blur();
    });
    await p.screenshot({ path: shot("mobile-overlap"), fullPage: true });
    await desktop();
    await p.setViewportSize({ width: 1360, height: 1040 });
    await shotPage("desktop-overlap");
    await p.setViewportSize({ width: 320, height: 800 });
    await p.evaluate(() => (document.documentElement.style.fontSize = "125%"));
    await check();
    const fits = await p
      .locator(".grid button")
      .evaluateAll((els) =>
        els.every(
          (el) =>
            el.scrollWidth <= el.clientWidth + 1 &&
            el.scrollHeight <= el.clientHeight + 1,
        ),
      );
    assert(fits);
    await day(16);
    assert.equal(await p.locator("#rows .row").count(), 15);
    await p.evaluate(() => (document.documentElement.style.fontSize = ""));
    await desktop();
    await day(8);
    await row().click();
    assert.equal(await p.locator("[data-extra]").count(), 2);
    await p
      .locator("label.check")
      .filter({ hasText: "Mercury anniversary" })
      .locator("input")
      .check();
    assert.match(
      await p.locator("canvas").getAttribute("aria-label"),
      /Mercury anniversary/,
    );
    await p.setViewportSize({ width: 1360, height: 1200 });
    await p.locator("#info").screenshot({ path: shot("desktop-mixed-joint") });
    // Replace only the operating system handoff. Never open a native target.
    await p.evaluate(() => {
      Object.defineProperty(navigator, "canShare", {
        configurable: true,
        value: () => !window.forceFallback,
      });
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (payload) => {
          if (window.shareError) {
            window.shareAttempts++;
            throw new DOMException("Simulated handoff", window.shareError);
          }
          const f = payload.files[0];
          window.previewResult = {
            keys: Object.keys(payload).sort(),
            filename: f.name,
            type: f.type,
            text: payload.text,
            hash: Array.from(
              new Uint8Array(
                await crypto.subtle.digest("SHA-256", await f.arrayBuffer()),
              ),
              (x) => x.toString(16).padStart(2, "0"),
            ).join(""),
          };
        },
      });
    });
    const handoff = async () => {
      await p.evaluate(() => (window.previewResult = null));
      await p.click("#share");
      await p.waitForFunction(() => window.previewResult !== null);
      return p.evaluate(() => window.previewResult);
    };
    const webAppUrl = "https://levgrav.github.io/lab/orbital/";
    const link = p.locator("#linkText a");
    for (const card of ["joint", "single"]) {
      if (card === "single") {
        await p.click("#info [data-close]");
        await row().click();
      }
      assert.equal(
        await p.locator("[data-extra]:checked").count(),
        card === "joint" ? 1 : 0,
      );
      assert.equal(await p.isChecked("#include"), false);
      const imageHash = bytes(await download("#png"));
      for (const enabled of [true, false]) {
        await p.setChecked("#include", enabled);
        await p.evaluate(() => {
          window.forceFallback = false;
        });
        const payload = await handoff();
        assert.deepEqual(payload.keys, enabled ? ["files", "text"] : ["files"]);
        assert.equal(payload.text, enabled ? webAppUrl : undefined);
        assert.equal(payload.type, "image/png");
        assert.equal(payload.hash, imageHash);

        await p.evaluate(() => {
          window.forceFallback = true;
        });
        assert.equal(bytes(await download("#share")), imageHash);
        assert.equal(await link.isVisible(), enabled);
        assert.equal(
          (await p.innerText("#delivery")).includes("Copy the link"),
          enabled,
        );
        if (enabled) {
          assert.equal(await link.getAttribute("href"), webAppUrl);
          assert.equal(await link.textContent(), webAppUrl);
          await p.locator("#info").screenshot({ path: shot(card + "-link") });
        }
      }
      console.log(
        card,
        "card passed native payload and download fallback checks with link on and off",
      );
    }
    // A failed, cancelled or dismissed card must leave no download or stale handoff.
    let unexpectedFiles = 0;
    const trackFile = () => unexpectedFiles++;
    p.on("download", trackFile);
    for (const name of ["AbortError", "NotAllowedError"]) {
      await p.evaluate((error) => {
        window.forceFallback = false;
        window.shareAttempts = 0;
        window.shareError = error;
      }, name);
      await p.click("#share");
      await p.waitForFunction(
        () =>
          window.shareAttempts === 1 &&
          !document.querySelector("#share").disabled,
      );
      assert.equal(
        (await p.innerText("#delivery")).includes("Sharing failed"),
        name !== "AbortError",
      );
    }
    await p.evaluate(() => {
      document.querySelector("#info canvas").toBlob = (cb) => {
        window.completePreview = () =>
          cb(new Blob(["stale"], { type: "image/png" }));
      };
    });
    await p.click("#share");
    await p.click("#info [data-close]");
    await p.evaluate(() => window.completePreview());
    await p.waitForFunction(() => !document.querySelector("#info canvas"));
    assert.equal(await p.evaluate(() => window.shareAttempts), 1);
    assert.equal(unexpectedFiles, 0);
    p.off("download", trackFile);
    console.log("Cancelled, failed and stale card handoffs left no downloads");
    await tab("Orbits");
    await p.selectOption("#person", { label: "Finley" });
    await select("");
    const images = new Set();
    for (let i = 0; i < 8; i++) {
      await p.locator(".row").nth(i).click();
      const img = await download("#png");
      const title = (await p.locator("#info").innerText()).match(
        /Mercury|Venus|Earth|Mars|Jupiter|Saturn|Uranus|Neptune/,
      );
      assert(title);
      fs.writeFileSync(shot("portrait-" + title[0]), img);
      if (title[0] === "Uranus")
        await p.locator("#info").screenshot({ path: shot("uranus-card") });
      assert.equal(img.readUInt32BE(16), 1080);
      assert.equal(img.readUInt32BE(20), 1350);
      images.add(bytes(img));
      await p.click("#info [data-close]");
    }
    assert.equal(images.size, 8);
    await tab("Calendar");
    await p.selectOption("#person", { label: "All events" });
    await p.selectOption("#mode", "jpl");
    await waitForSave();
    await p.waitForSelector(".grid", { timeout: 90000 });
    await select("2");
    await day(8);
    assert.equal((await dots(8)).length, 2);
    await row().click();
    assert.match(await p.locator("#info").innerText(), /JPL DE440/);
    await p.click("#info [data-close]");
    await p.selectOption("#mode", "calendar");
    await waitForSave();
    await p.evaluate(() =>
      localStorage.setItem("orbital.web.v1", '{"mode":"calendar","events":[]}'),
    );
    await p.selectOption("#mode", "jpl");
    await waitForSave();
    await p.waitForSelector("#storage:not(:empty)");
    assert.match(await p.locator("#storage").innerText(), /another tab/);
    assert.equal(
      await p.evaluate(
        () => JSON.parse(localStorage.getItem("orbital.web.v1")).events.length,
      ),
      0,
    );
    console.log(
      "Same-color overlap, +12, 125% font, all eight card exports, mixed choices, simulated share handoff and cross-tab conflict passed",
    );
    assert.deepEqual(await p.evaluate(() => window.policyErrors), []);
    await p.evaluate(() => localStorage.setItem("orbital.web.v1", "{bad"));
    await p.reload();
    await p.waitForSelector("#storage:not(:empty)");
    await p.selectOption("#mode", "jpl");
    await waitForSave();
    assert.equal(
      await p.evaluate(() => localStorage.getItem("orbital.web.v1")),
      "{bad",
    );
    assert.deepEqual(await p.evaluate(() => window.policyErrors), []);
    // Use a second blank profile for simultaneous edits to the same starting library.
    const separate = await b.newContext();
    const tabs = await Promise.all([separate.newPage(), separate.newPage()]);
    await Promise.all(
      tabs.map(async (page) => {
        await page.goto(url);
        await page.waitForSelector("nav button");
        await page.click("#add");
      }),
    );
    await Promise.all(
      tabs.map(async (page, i) => {
        await page.fill("[name=title]", ["Ari", "Sam"][i]);
        await page.fill("[name=date]", "20000101");
      }),
    );
    await Promise.all(tabs.map((page) => page.click("#entry .cta")));
    await Promise.all(
      tabs.map((page) => page.waitForSelector("#editor", { state: "hidden" })),
    );
    await Promise.all(
      tabs.map((page) =>
        page.waitForFunction(
          () =>
            document.querySelector("#storage").innerText ||
            document.querySelector("#rows"),
        ),
      ),
    );
    await Promise.all(tabs.map(waitForSave));
    const warnings = await Promise.all(
      tabs.map((page) => page.innerText("#storage")),
    );
    assert.equal(
      warnings.filter((text) => text.includes("another tab")).length,
      1,
    );
    assert.equal(
      await tabs[0].evaluate(
        () => JSON.parse(localStorage.getItem("orbital.web.v1")).events.length,
      ),
      1,
    );
    await Promise.all(
      tabs.map((page) =>
        page.waitForFunction(
          () => document.querySelector("[name=title]").value === "",
        ),
      ),
    );
    await separate.close();
    console.log(
      "Content policy, dismissed form and simultaneous two-tab save checks passed",
    );
    assert.deepEqual(errors, []);
    console.log("Browser functional checks passed", prefix);
  } catch (e) {
    if (p) {
      console.log(
        await p
          .locator("body")
          .innerText()
          .then((v) => v.slice(0, 650)),
      );
      await p.screenshot({ path: shot("failure") });
    }
    throw e;
  } finally {
    await b.close();
    if (!live) server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
