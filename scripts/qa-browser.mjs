import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = dirname(SCRIPT_DIR);
const OUT_DIR = process.env.QA_OUT_DIR || join(PROJECT_ROOT, "artifacts", "qa-browser");
const HOST = "127.0.0.1";
const HTTP_SCHEME = "http:";

const DEFAULT_BROWSER_CANDIDATES = [
  process.env.QA_BROWSER_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium"
].filter(Boolean);

function findBrowserExecutable() {
  for (const candidate of DEFAULT_BROWSER_CANDIDATES) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error("Chrome/Edge が見つかりません。環境変数 QA_BROWSER_PATH に実行ファイルパスを指定してください。");
}

function makeOrigin(port) {
  return `${HTTP_SCHEME}//${HOST}:${port}`;
}

async function reservePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, HOST, resolve);
  });
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  return port;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForHttpOk(url, attempts = 50, intervalMs = 120) {
  let lastError = null;
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch (error) {
      lastError = error;
    }
    await sleep(intervalMs);
  }
  throw lastError || new Error(`Timed out waiting for ${url}`);
}

async function waitForPageTarget(cdpPort) {
  const endpoint = `${makeOrigin(cdpPort)}/json`;
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(endpoint);
      if (response.ok) {
        const targets = await response.json();
        const page = targets.find((target) => target.type === "page" && target.webSocketDebuggerUrl);
        if (page) return page;
      }
    } catch {}
    await sleep(150);
  }
  throw new Error(`Chrome CDP target did not become ready on port ${cdpPort}`);
}

if (typeof WebSocket !== "function") {
  throw new Error("Node.js v22/v24 以降の組み込み WebSocket が必要です。");
}

const browserPath = findBrowserExecutable();
const serverPort = await reservePort();
const cdpPort = await reservePort();
const userDataDir = mkdtempSync(join(tmpdir(), "tsum-qa-chrome-"));
mkdirSync(OUT_DIR, { recursive: true });

const serverProc = spawn(process.execPath, [join(PROJECT_ROOT, "scripts", "serve.mjs")], {
  cwd: PROJECT_ROOT,
  env: { ...process.env, PORT: String(serverPort) },
  stdio: ["ignore", "pipe", "pipe"]
});

const chromeProc = spawn(browserPath, [
  "--headless=new",
  "--disable-gpu",
  "--no-first-run",
  "--no-default-browser-check",
  `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${userDataDir}`,
  "--window-size=414,736",
  "about:blank"
], { stdio: "ignore" });

let ws = null;
try {
  const baseUrl = makeOrigin(serverPort);
  await waitForHttpOk(`${baseUrl}/`);
  const pageTarget = await waitForPageTarget(cdpPort);

  ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const exceptions = [];
  const consoleLogs = [];
  const jsResponses = [];
  const badResponses = [];
  const failedLoads = [];

  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") {
      exceptions.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
    } else if (msg.method === "Runtime.consoleAPICalled") {
      consoleLogs.push({
        type: msg.params.type,
        text: (msg.params.args || []).map((arg) => arg.value ?? arg.description ?? "").join(" ")
      });
    } else if (msg.method === "Network.responseReceived") {
      const { url, status } = msg.params.response;
      const shortUrl = url.startsWith(baseUrl) ? url.slice(baseUrl.length) : url;
      if (status >= 400) badResponses.push({ url: shortUrl, status });
      if (/\.m?js(\?|$)/.test(url)) jsResponses.push({ url: shortUrl, status });
    } else if (msg.method === "Network.loadingFailed") {
      failedLoads.push({
        type: msg.params.type,
        errorText: msg.params.errorText
      });
    }
  });

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

  const evalJs = async (expression) => {
    const result = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    }
    return result.result?.value;
  };

  const clickLogical = async (x, y) => {
    const pt = await evalJs(`(() => {
      const r = document.getElementById("gameCanvas").getBoundingClientRect();
      return { x: r.left + (${x}) * r.width / 414, y: r.top + (${y}) * r.height / 736 };
    })()`);
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pt.x, y: pt.y });
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: pt.x, y: pt.y, button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pt.x, y: pt.y, button: "left", clickCount: 1 });
  };

  const saveScreenshot = async (filename) => {
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    const filePath = join(OUT_DIR, filename);
    writeFileSync(filePath, Buffer.from(data, "base64"));
    return filePath;
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 414,
    height: 736,
    deviceScaleFactor: 2,
    mobile: true
  });

  await send("Page.navigate", { url: `${baseUrl}/` });
  for (let i = 0; i < 60; i += 1) {
    if (await evalJs(`Boolean(window.game && window.game.state === "title")`)) break;
    await sleep(150);
  }
  await sleep(800);

  const titleInfo = await evalJs(`(() => {
    const canvas = document.getElementById("gameCanvas");
    const rect = canvas.getBoundingClientRect();
    return {
      state: game.state,
      myTsum: game.myTsum?.id || null,
      skillLevel: game.selectedSkillLevel,
      canvasCss: { w: Math.round(rect.width), h: Math.round(rect.height) },
      canvasBacking: { w: canvas.width, h: canvas.height },
      bootHidden: Boolean(document.getElementById("bootStatus")?.hidden),
      playRect: game.getTitlePlayRect?.() || null
    };
  })()`);
  const titleShot = await saveScreenshot("01_title.png");

  if (titleInfo.playRect) {
    await clickLogical(
      titleInfo.playRect.x + titleInfo.playRect.w / 2,
      titleInfo.playRect.y + titleInfo.playRect.h / 2
    );
    await sleep(350);
  }
  const navigatedToItemsByClick = await evalJs(`game.state === "items"`);
  if (!navigatedToItemsByClick) {
    await evalJs(`game.state = "items"; game.render();`);
    await sleep(250);
  }

  const itemsInfo = await evalJs(`(() => ({
    state: game.state,
    itemCount: (game.getItemRects?.() || []).length,
    playRect: game.getItemsPlayRect?.() || null
  }))()`);
  const itemsShot = await saveScreenshot("02_items.png");

  if (itemsInfo.playRect) {
    await clickLogical(
      itemsInfo.playRect.x + itemsInfo.playRect.w / 2,
      itemsInfo.playRect.y + itemsInfo.playRect.h / 2
    );
  } else {
    await evalJs(`game.startGame()`);
  }
  for (let i = 0; i < 40; i += 1) {
    if (await evalJs(`game.state === "playing"`)) break;
    await sleep(100);
  }
  await sleep(1300);

  const playingInfo = await evalJs(`(() => ({
    state: game.state,
    tsumCount: game.tsums.length,
    timeRemaining: Number(game.timeRemaining.toFixed(2)),
    score: game.score,
    coins: game.coins,
    renderQuality: game.renderQualityMode
  }))()`);
  const playingShot = await saveScreenshot("03_playing.png");

  const jsByBase = {};
  for (const entry of jsResponses) {
    const base = entry.url.split("?")[0];
    (jsByBase[base] = jsByBase[base] || []).push(entry.url);
  }
  const duplicateJs = Object.fromEntries(
    Object.entries(jsByBase).filter(([, list]) => list.length > 1)
  );

  const report = {
    browserPath,
    viewport: { width: 414, height: 736, deviceScaleFactor: 2 },
    titleInfo,
    navigatedToItemsByClick,
    itemsInfo,
    playingInfo,
    jsRequestCount: jsResponses.length,
    duplicateJs,
    exceptions,
    badResponses,
    failedLoads,
    consoleLogs,
    screenshots: {
      title: titleShot,
      items: itemsShot,
      playing: playingShot
    }
  };

  const reportPath = join(OUT_DIR, "qa-report.json");
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, reportPath }, null, 2));

  const hasErrors =
    exceptions.length > 0
    || badResponses.length > 0
    || failedLoads.length > 0
    || Object.keys(duplicateJs).length > 0;
  if (hasErrors) {
    process.exitCode = 1;
  }
} finally {
  try { ws?.close(); } catch {}
  try { if (!chromeProc.killed) chromeProc.kill(); } catch {}
  try { if (!serverProc.killed) serverProc.kill(); } catch {}
  await sleep(200);
  try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
}
