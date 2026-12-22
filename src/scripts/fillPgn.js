(async () => {
    showToastMessage("Filling pgn...");
    const pgnResult = await chrome.runtime.sendMessage({ type: "getPgnResult" });
    (await waitForElm(SELECTORS.lichess.pgnInput)).value = pgnResult.pgn;
    (await waitForElm(SELECTORS.lichess.analyseButton)).click();
    (await waitForElm(SELECTORS.lichess.submitButton)).click();
})().catch((err) => ({ error: err.message }));
