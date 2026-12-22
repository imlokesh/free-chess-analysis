function showRatingPrompt(games, days) {
    const REVIEWS_URL = "https://chromewebstore.google.com/detail/fkakfklkhmjkkehkjchemdgeoldekdml/reviews";
    const VISIBLE_MS = 15000;

    document.getElementById("fca-rating-prompt")?.remove();
    const host = document.createElement("div");
    host.id = "fca-rating-prompt";
    // A shadow root keeps lichess's styles out of the card, and the card's styles out of lichess
    const root = host.attachShadow({ mode: "open" });

    const styles = new CSSStyleSheet();
    styles.replaceSync(`
        .card {
            position: fixed;
            left: 20px;
            bottom: 20px;
            z-index: 99999;
            display: flex;
            width: 344px;
            max-width: calc(100vw - 40px);
            overflow: hidden;
            border-radius: 12px;
            background: #fff;
            color: #2b2529;
            font: 14px/1.45 system-ui, sans-serif;
            box-shadow: 0 0 0 1px rgb(43 37 41 / 0.08), 0 10px 30px rgb(43 37 41 / 0.28);
            transition: opacity 0.3s ease, transform 0.3s ease;
        }
        .card.hidden { opacity: 0; transform: translateY(12px); }
        .art {
            flex: 0 0 84px;
            display: grid;
            place-items: center;
            background:
                radial-gradient(ellipse 45% 65% at 60% 55%, #d3ebd9, transparent),
                linear-gradient(160deg, #f9bab3, #f2ccd9 28%, #b4bbdf 70%, #acaad5);
        }
        .art img { width: 52px; height: 52px; }
        .body { flex: 1; padding: 16px 18px 14px; }
        .title { margin: 0 0 4px; font-size: 15px; font-weight: 650; }
        .text { margin: 0 0 12px; }
        .actions { display: flex; align-items: center; gap: 6px; }
        .actions > * {
            padding: 7px 14px;
            border: 0;
            border-radius: 7px;
            font: inherit;
            font-weight: 600;
            text-decoration: none;
            cursor: pointer;
        }
        .rate { background: #855151; color: #fff; }
        .rate:hover { background: #6f4242; }
        .dismiss { background: none; color: #655a64; }
        .dismiss:hover { background: #f1eef1; }
        .actions > :focus-visible { outline: 2px solid #855151; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) { .card { transition: none; } }
    `);
    root.adoptedStyleSheets = [styles];

    const create = (tag, className, props) => Object.assign(document.createElement(tag), { className, ...props });
    const card = create("section", "card hidden", { ariaLabel: "Free Chess Analysis" });
    const art = create("div", "art");
    const body = create("div", "body");
    const actions = create("div", "actions");
    const rate = create("a", "rate", {
        textContent: "Rate Extension",
        href: REVIEWS_URL,
        target: "_blank",
        rel: "noopener"
    });
    const dismiss = create("button", "dismiss", { textContent: "Dismiss", type: "button" });

    art.append(create("img", "", { src: chrome.runtime.getURL("img/128.png"), alt: "" }));
    actions.append(rate, dismiss);
    body.append(
        create("p", "title", { textContent: "Free Chess Analysis" }),
        create("p", "text", {
            textContent: `You've analyzed ${games} games in the past ${days} days using this extension.`
        }),
        actions
    );
    card.append(art, body);
    root.append(card);
    document.body.append(host);
    card.getBoundingClientRect(); // makes the browser draw the hidden state first, so the card fades in
    card.classList.remove("hidden");

    const hide = () => {
        clearTimeout(timer);
        card.classList.add("hidden");
        setTimeout(() => host.remove(), 300);
    };
    let timer = setTimeout(hide, VISIBLE_MS);
    // Don't disappear while someone is reading it or about to click
    card.addEventListener("pointerenter", () => clearTimeout(timer));
    card.addEventListener("pointerleave", () => {
        clearTimeout(timer);
        timer = setTimeout(hide, VISIBLE_MS);
    });

    const answer = () => {
        hide();
        chrome.storage.local.set({ ratingAnswered: true });
    };
    rate.addEventListener("click", answer);
    dismiss.addEventListener("click", answer);
}
