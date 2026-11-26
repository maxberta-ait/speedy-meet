const HOST = "com.mberta.meet_opener";
// A meeting code (abc-defg-hij) or a lookup/ link. Not the landing page or other Meet pages.
const MEET_RE = /^https:\/\/meet\.google\.com\/(?:meet\/)?(?:[a-z]{3}-[a-z]{4}-[a-z]{3}|lookup\/[^/?#]+)(?:[/?#]|$)/i;
const DEDUPE_MS = 10000;
const recent = new Map(); // meeting key -> timestamp; checked and set synchronously

async function isEnabled() {
  const { enabled = true } = await chrome.storage.local.get("enabled");
  return enabled;
}

function setBadge(enabled) {
  chrome.action.setBadgeText({ text: enabled ? "" : "OFF" });
  chrome.action.setTitle({ title: `Meet App Opener: ${enabled ? "ON" : "OFF"} (click to toggle)` });
}

chrome.action.onClicked.addListener(async () => {
  const enabled = !(await isEnabled());
  await chrome.storage.local.set({ enabled });
  setBadge(enabled);
});
chrome.runtime.onStartup.addListener(async () => setBadge(await isEnabled()));
chrome.runtime.onInstalled.addListener(async () => setBadge(await isEnabled()));

function meetingKey(url) {
  const u = new URL(url);
  return u.pathname.replace(/^\/meet\//, "/").toLowerCase();
}

function isBlankish(url) {
  return !url || url === "about:blank" || url.startsWith("chrome://newtab") ||
         url.startsWith("chrome-search://") || url.startsWith("https://www.google.com/url") ||
         MEET_RE.test(url);
}

// The native host loads the meeting in an idle Meet app window if one is open (extensions
// can't see installed-app windows), otherwise it launches the Meet app at this URL.
async function openInApp(url) {
  try {
    const resp = await chrome.runtime.sendNativeMessage(HOST, { url });
    if (resp && resp.ok) return true;
    console.warn("Native host refused:", resp);
  } catch (e) {
    console.warn("Native host failed:", e);
  }
  return false;
}

async function handle(tabId, url) {
  if (!MEET_RE.test(url)) return;
  if (new URL(url).searchParams.has("inbrowser")) return; // escape hatch: ?inbrowser keeps it in the tab

  // Claim this meeting before any await, so the two navigation events can't both launch it.
  const key = meetingKey(url);
  const last = recent.get(key);
  if (last && Date.now() - last < DEDUPE_MS) return;
  recent.set(key, Date.now());

  const tab = await chrome.tabs.get(tabId).catch(() => null);
  const win = tab && await chrome.windows.get(tab.windowId).catch(() => null);
  if (!tab || !win || win.type !== "normal" || !(await isEnabled())) {
    // Not ours to handle (e.g. the Meet app window itself navigating).
    if (!tab || !win || win.type === "normal") recent.delete(key);
    return;
  }

  const previousUrl = tab.url;
  if (!(await openInApp(url))) {
    recent.delete(key); // leave the meeting in the browser tab
    return;
  }

  // Meeting is now in the app: clean up the browser tab.
  if (isBlankish(previousUrl)) {
    chrome.tabs.remove(tabId).catch(() => {});
  } else {
    // Tab was showing something else (e.g. Calendar) before: go back to it.
    chrome.tabs.goBack(tabId).catch(() => chrome.tabs.remove(tabId).catch(() => {}));
  }
}

// Fires early for direct links; onCommitted catches links that arrive through redirects
// (e.g. google.com/url?q=...).
const filter = { url: [{ hostEquals: "meet.google.com" }] };
chrome.webNavigation.onBeforeNavigate.addListener(d => { if (d.frameId === 0) handle(d.tabId, d.url); }, filter);
chrome.webNavigation.onCommitted.addListener(d => { if (d.frameId === 0) handle(d.tabId, d.url); }, filter);
