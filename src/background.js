// The whole import runs as one async function, and its state lives only in memory. Chrome stops an idle worker after
// 30 seconds, so every wait must be shorter than that or be a pending chrome.* call. If the worker does stop,
// the state goes with it and the next click starts fresh.
const PAGE_LOAD_TIMEOUT_MS = 25000;

// Who sees the rating request: at most two, and none after someone clicks Rate or Dismiss.
// minDays counts from the first import for the first request, and from the first request for the second.
const DAY_MS = 24 * 60 * 60 * 1000;
const RATING_REQUESTS = [
    { minImports: 10, minDays: 3 },
    { minImports: 50, minDays: 14 }
];

let running = false;
let pgnResult = null;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "getPgnResult") sendResponse(pgnResult);
    if (message.type === "log") console.log(message.content);
});

const rule = {
    conditions: [
        new chrome.declarativeContent.PageStateMatcher({
            pageUrl: { hostSuffix: ".chess.com", schemes: ["https"] }
        })
    ],
    actions: [new chrome.declarativeContent.ShowAction()]
};

chrome.runtime.onInstalled.addListener(() => {
    chrome.action.disable();
    chrome.declarativeContent.onPageChanged.removeRules(undefined, () => {
        chrome.declarativeContent.onPageChanged.addRules([rule]);
    });
});

chrome.action.onClicked.addListener(async (tab) => {
    if (running) {
        await notifyTab(tab.id, "Free Chess Analysis is already running — please wait for it to finish.");
        return;
    }

    running = true;
    let activeTabId = tab.id;
    try {
        pgnResult = await runScript(tab.id, "getPgn.js");

        const lichessTab = await chrome.tabs.create({ url: "https://lichess.org/paste", index: tab.index + 1 });
        activeTabId = lichessTab.id;

        await waitForPage(lichessTab.id, (url) => url.startsWith("https://lichess.org/"));
        await runScript(lichessTab.id, "fillPgn.js");
        await waitForPage(lichessTab.id, (url) => !url.startsWith("https://lichess.org/paste"));
        await runScript(lichessTab.id, "setAnalysisOptions.js");
        await countImport(lichessTab.id);
    } catch (err) {
        console.error("Free Chess Analysis:", err);
        // Not awaited: on a page that never finishes loading this would block the next click
        notifyTab(activeTabId, `Free Chess Analysis: ${err.message}`);
    } finally {
        running = false;
        pgnResult = null;
    }
});

// Chrome doesn't report errors thrown by injected scripts, so ours return { error } instead.
async function runScript(tabId, file) {
    const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId },
        files: ["scripts/common.js", `scripts/${file}`]
    });
    if (result?.error) throw new Error(result.error);
    return result;
}

// Resolves once the tab has finished loading a page whose URL passes the check.
function waitForPage(tabId, matches) {
    return new Promise((resolve, reject) => {
        const check = (tab) => {
            if (tab.status === "complete" && tab.url && matches(tab.url)) finish(resolve);
        };
        const onUpdated = (id, changeInfo, tab) => {
            if (id === tabId) check(tab);
        };
        const onRemoved = (id) => {
            if (id === tabId) finish(reject, new Error("The lichess tab was closed"));
        };
        const timer = setTimeout(
            () => finish(reject, new Error("Lichess didn't respond in time")),
            PAGE_LOAD_TIMEOUT_MS
        );

        function finish(settle, value) {
            clearTimeout(timer);
            chrome.tabs.onUpdated.removeListener(onUpdated);
            chrome.tabs.onRemoved.removeListener(onRemoved);
            settle(value);
        }

        chrome.tabs.onUpdated.addListener(onUpdated);
        chrome.tabs.onRemoved.addListener(onRemoved);
        // The page may already have loaded before we started listening
        chrome.tabs.get(tabId).then(check, (err) => finish(reject, err));
    });
}

// Counts a finished import and asks for a rating when one is due. The count never leaves the browser.
// The request is saved before it is shown, so a failure here can only mean one request too few.
async function countImport(tabId) {
    try {
        const { rating, ratingAnswered } = await chrome.storage.local.get(["rating", "ratingAnswered"]);
        const now = Date.now();
        const { imports, firstImport, requests, lastRequest } = rating ?? { imports: 0, firstImport: now, requests: 0 };
        const next = RATING_REQUESTS[requests];
        if (ratingAnswered || !next) return;

        const count = imports + 1;
        const isDue = count >= next.minImports && now - (lastRequest ?? firstImport) >= next.minDays * DAY_MS;
        await chrome.storage.local.set({
            rating: {
                imports: count,
                firstImport,
                requests: isDue ? requests + 1 : requests,
                lastRequest: isDue ? now : lastRequest
            }
        });
        if (!isDue) return;

        await chrome.scripting.executeScript({ target: { tabId }, files: ["scripts/ratingPrompt.js"] });
        await chrome.scripting.executeScript({
            target: { tabId },
            func: (games, days) => showRatingPrompt(games, days),
            args: [count, Math.ceil((now - firstImport) / DAY_MS)]
        });
    } catch (err) {
        console.error("Free Chess Analysis: rating request failed", err);
    }
}

async function notifyTab(tabId, message) {
    try {
        await chrome.scripting.executeScript({ target: { tabId }, files: ["scripts/common.js"] });
        await chrome.scripting.executeScript({
            target: { tabId },
            func: (msg) => showToastMessage(msg, 6000),
            args: [message]
        });
    } catch (err) {
        console.error("Free Chess Analysis: failed to notify tab", err);
    }
}
