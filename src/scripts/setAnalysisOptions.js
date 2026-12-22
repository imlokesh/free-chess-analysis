async function enableEngine() {
    const found = await waitForElm(SELECTORS.lichess.evalToggleCheckbox).catch(() => null);
    if (!found) return false;
    await delay(1000);

    if (!document.querySelector(SELECTORS.lichess.evalToggleCheckbox).checked) {
        chrome.runtime.sendMessage({ type: "log", content: "enabling local evaluation" });
        document.querySelector(SELECTORS.lichess.evalToggleLabel)?.click();
    }
    await delay(1000);
    return true;
}

async function flipBoard() {
    if (document.querySelector(SELECTORS.lichess.boardBlackOrientation)) return;

    chrome.runtime.sendMessage({ type: "log", content: "flipping board" });
    showToastMessage("Flipping board...", 1500);

    const menuBtn = document.querySelector(SELECTORS.lichess.menuButton);
    menuBtn?.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    const actionMenu = await waitForElm(SELECTORS.lichess.actionMenu);
    await delay(500);

    [...actionMenu.querySelectorAll("button, a")]
        .find((el) => {
            const text =
                `${el.textContent || ""} ${el.getAttribute("title") || ""} ${el.getAttribute("aria-label") || ""}`.toLowerCase();
            return text.includes("flip");
        })
        ?.click();
}

(async () => {
    const { isWhite } = await chrome.runtime.sendMessage({ type: "getPgnResult" });

    const engineFound = await enableEngine();
    if (!isWhite) await flipBoard();
    if (!engineFound) throw new Error("Game imported, but the engine switch wasn't found.");
})().catch((err) => ({ error: err.message }));
