showToastMessage("Waiting for game PGN...");
chrome.runtime.sendMessage({ type: "log", content: `extension clicked... waiting for pgn` });

async function getPgn() {
    let username = null;
    const focusMode = document.body.classList.contains("theatre-mode");

    if (focusMode) {
        chrome.runtime.sendMessage({ type: "log", content: `focus mode detected` });
        document.querySelector(SELECTORS.chessCom.focusModeToggle)?.click();
    }

    const players = document.querySelectorAll(SELECTORS.chessCom.playerUsernames);
    if (players && players[1]) username = players[1].textContent;

    chrome.runtime.sendMessage({ type: "log", content: `username: ${username}` });

    let pgn;
    try {
        const shareButton = await waitForElm(SELECTORS.chessCom.shareButton).catch(() => {
            throw new Error("Couldn't find the Share button. Open a chess.com game and try again.");
        });
        shareButton.click();
        (await waitForElm(SELECTORS.chessCom.pgnTab)).click();
        pgn = (await waitForElm(SELECTORS.chessCom.pgnTextarea)).value;
        document.querySelector(SELECTORS.chessCom.closeShareModal)?.click();
    } finally {
        if (focusMode) document.querySelector(SELECTORS.chessCom.focusModeToggle)?.click();
    }
    if (!pgn) throw new Error("chess.com returned an empty PGN");

    const result = {
        pgn,
        isWhite: username == null || pgn.includes(`[White "${username}"]`)
    };

    chrome.runtime.sendMessage({ type: "log", content: result });

    return result;
}

getPgn().catch((err) => ({ error: err.message }));
