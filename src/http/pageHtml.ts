const STYLE = `
:root {
    --black: #000;
    --white: #fff;
    --mist: #f0f4fa;
    --grey: #5f6368;
    --blue: #1a73e8;
    --sky: #8ab8ff;
    font-family: "Google Sans Flex", "Google Sans", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    font-size: 16px;
    line-height: 1.5;
}
* { box-sizing: border-box; margin: 0; }
[hidden] { display: none !important; }
body { background: var(--white); color: var(--black); }
h1, h2 { font-weight: 500; text-wrap: balance; }
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; border: 0; border-radius: 48px; padding: 12px 24px; font-weight: 500; white-space: nowrap; }
button:disabled { opacity: .6; cursor: progress; }
a { color: inherit; }
:focus-visible { outline: 3px solid var(--sky); outline-offset: 2px; }
.primary { background: var(--blue); color: var(--white); }
.primary:hover:enabled { background: #1765cc; }
.label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

.hero {
    color-scheme: dark;
    background: radial-gradient(70% 55% at 50% 108%, #346bf0b3, #3186ff33 55%, transparent) var(--black);
    color: var(--white);
    min-height: 88svh;
    padding: 0 20px 72px;
    display: flex;
    flex-direction: column;
}
header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    height: 72px;
    border-bottom: 1px solid #ffffff26;
}
header span { font-size: 1.375rem; font-weight: 500; letter-spacing: -.03em; }
header a { text-decoration: none; padding: 8px 0; }
header a:hover { text-decoration: underline; text-underline-offset: 4px; }
.center { width: 100%; max-width: 820px; margin: auto; padding-top: 56px; text-align: center; }
h1 { font-size: clamp(2.75rem, 7.2vw, 5.25rem); line-height: 1.02; letter-spacing: -.035em; }
h1 span { display: inline-block; animation: focus .9s both cubic-bezier(.2, .7, .2, 1); }
h1 span:nth-child(2) { animation-delay: .12s; }
h1 span:nth-child(3) { animation-delay: .24s; }
.hero p.intro { margin: 20px auto 36px; max-width: 34em; font-size: 1.25rem; line-height: 1.4; color: #c4c7c5; text-wrap: balance; }
@keyframes focus { from { opacity: 0; filter: blur(16px); } }

.composer {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px;
    border: 1px solid #ffffff3d;
    border-radius: 40px;
    background: #16181c;
}
.composer:focus-within { border-color: var(--sky); }
.composer input { flex: 1; min-width: 0; padding: 12px 16px; border: 0; background: none; outline: 0; font-size: 1.125rem; }
.composer input::placeholder { color: #9aa0a6; }
.composer select { padding: 12px 14px; border: 0; border-radius: 24px; background: #2a2d33; cursor: pointer; }
.error { margin-top: 16px; font-weight: 500; }
.hero .error { color: #ffb4ab; }
.card .error { color: #b3261e; }

#created { margin-top: 40px; animation: focus .6s both cubic-bezier(.2, .7, .2, 1); }
#code-characters { display: flex; justify-content: center; gap: clamp(4px, 1vw, 10px); }
#code-characters span {
    flex: 0 1 84px;
    padding: clamp(8px, 2vw, 16px) 0;
    border-radius: clamp(12px, 2.4vw, 24px);
    background: #ffffff1a;
    font-size: clamp(1.75rem, 6vw, 3.5rem);
    font-weight: 500;
    line-height: 1.1;
}
#code-characters .digit { background: #d3e3fd; color: #062e6f; }
.hint { margin-top: 12px; color: #c4c7c5; }
.actions { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 12px; margin-top: 24px; }
#short-url { font-size: 1.25rem; text-underline-offset: 5px; overflow-wrap: anywhere; margin-right: 8px; }
.secondary { background: #ffffff26; }
.secondary:hover { background: #ffffff3d; }

.check {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 40px;
    align-items: center;
    max-width: 1185px;
    margin: auto;
    padding: 96px 20px;
}
h2 { font-size: clamp(2rem, 4vw, 3rem); line-height: 1.1; letter-spacing: -.04em; }
.check > div > p { margin-top: 20px; max-width: 26em; font-size: 1.25rem; line-height: 1.4; color: var(--grey); }
.card { min-width: 0; min-height: 380px; padding: clamp(20px, 3vw, 36px); border-radius: 32px; background: var(--mist); }
.card form { display: flex; gap: 8px; padding: 6px; border: 1px solid #747775; border-radius: 40px; background: var(--white); }
.card form:focus-within { border-color: var(--blue); }
.card input { flex: 1; min-width: 0; padding: 10px 16px; border: 0; background: none; outline: 0; }
#stats { margin-top: 32px; }
#click-count { display: block; font-size: 6rem; font-weight: 500; line-height: 1; letter-spacing: -.05em; font-variant-numeric: tabular-nums; }
dl { display: grid; grid-template-columns: auto 1fr; gap: 8px 20px; margin-top: 24px; }
dt { color: var(--grey); }
dd { overflow-wrap: anywhere; }

@media (max-width: 720px) {
    .composer { flex-wrap: wrap; border-radius: 32px; }
    .composer input { flex-basis: 100%; }
    .composer select, .composer button { flex: 1; }
    .check { grid-template-columns: 1fr; padding: 64px 20px; }
    .card { min-height: 0; }
    .card form { flex-direction: column; border-radius: 32px; }
}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
`;

/** Runs in the browser. Shows server data only through `textContent`, so a stored URL can never become HTML. */
const SCRIPT = `
const ADVICE = {
    url_invalid: "Enter the full address, starting with https:// or http://.",
    url_scheme_not_allowed: "Only web addresses work. Start with https:// or http://.",
    url_has_credentials: "Remove the username and password from the address, then try again.",
    url_too_long: "This address is too long. Use one with at most 2,048 characters.",
    body_too_large: "This address is too long. Use one with at most 2,048 characters.",
    link_not_found: "No active link has this code. Codes are 7 lowercase letters and digits, and stop working when they expire.",
};
const TRY_AGAIN = "The link service isn't responding. Try again in a moment.";

const $ = (id) => document.getElementById(id);
const formatTime = (iso) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

function handleSubmit(formId, resultId, request, show) {
    const form = $(formId);
    const button = form.querySelector("button");
    const error = $(formId + "-error");
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        $(resultId).hidden = true;
        error.hidden = true;
        button.disabled = true;
        try {
            const response = await request();
            const body = await response.json();
            if (response.ok) {
                show(body);
                $(resultId).hidden = false;
            } else {
                error.textContent = ADVICE[body.error.code] ?? TRY_AGAIN;
                error.hidden = false;
            }
        } catch {
            error.textContent = TRY_AGAIN;
            error.hidden = false;
        } finally {
            button.disabled = false;
        }
    });
}

const createLink = () => fetch("/links", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ long_url: $("long-url").value.trim(), ttl_seconds: Number($("lifetime").value) }),
});

function showCreated(link) {
    $("code-characters").replaceChildren(...[...link.code].map((character) => {
        const tile = document.createElement("span");
        tile.textContent = character;
        if (/[0-9]/.test(character)) tile.className = "digit";
        return tile;
    }));
    $("short-url").textContent = link.short_url;
    $("short-url").href = link.short_url;
    $("created-expiry").textContent = formatTime(link.expires_at);
    $("copy").textContent = "Copy link";
}

/** Accepts a code or a whole short link. Never changes the code's letters (FR-10). */
const readStats = () => fetch("/stats/" + encodeURIComponent($("code").value.trim().split("/").pop()));

function showStats(link) {
    $("click-count").textContent = link.click_count;
    $("click-word").textContent = link.click_count === 1 ? "click" : "clicks";
    $("last-click").textContent = link.last_accessed_at ? formatTime(link.last_accessed_at) : "Not opened yet";
    $("stats-long-url").textContent = link.long_url;
    $("stats-expiry").textContent = formatTime(link.expires_at);
}

handleSubmit("create", "created", createLink, showCreated);
handleSubmit("check", "stats", readStats, showStats);

$("copy").addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText($("short-url").textContent);
        $("copy").textContent = "Link copied";
    } catch {
        getSelection().selectAllChildren($("short-url"));
        $("copy").textContent = "Link selected, copy it now";
    }
});
`;

const ICON =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='10' fill='%231a73e8'/%3E%3Cpath d='M9 16h14' stroke='white' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E";

/** The whole page in one piece, so it loads nothing else (FR-16). */
export const PAGE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Short links you can say out loud</title>
<link rel="icon" href="${ICON}">
<style>${STYLE}</style>
</head>
<body>
<main>
<section class="hero">
    <header><span>Short links</span><a href="#check-clicks">Check clicks</a></header>
    <div class="center">
        <h1><span>Links you</span> <span>can say</span> <span>out loud</span></h1>
        <p class="intro">Turn a long address into seven characters that are easy to read over the phone.</p>
        <noscript><p class="error">Turn on JavaScript to create and check links here.</p></noscript>
        <form id="create" class="composer" novalidate>
            <label class="label" for="long-url">Long address</label>
            <input id="long-url" type="url" inputmode="url" placeholder="https://" autocomplete="off" spellcheck="false" aria-describedby="create-error">
            <label class="label" for="lifetime">Link lasts</label>
            <select id="lifetime">
                <option value="3600">1 hour</option>
                <option value="86400" selected>1 day</option>
                <option value="604800">7 days</option>
                <option value="2592000">30 days</option>
            </select>
            <button class="primary">Shorten</button>
        </form>
        <p id="create-error" class="error" role="alert" hidden></p>
        <div role="status">
            <div id="created" hidden>
                <div id="code-characters" aria-hidden="true"></div>
                <p class="hint">Letters are lowercase. Digits are in blue. Works until <span id="created-expiry"></span>.</p>
                <div class="actions">
                    <a id="short-url" target="_blank" rel="noopener"></a>
                    <button id="copy" type="button" class="secondary">Copy link</button>
                </div>
            </div>
        </div>
    </div>
</section>
<section class="check" id="check-clicks">
    <div>
        <h2>See how often a link was opened</h2>
        <p>Every visit counts, including repeats and link previews. The count is deleted when the link expires.</p>
    </div>
    <div class="card">
        <form id="check" novalidate>
            <label class="label" for="code">Code or short link</label>
            <input id="code" placeholder="Code or short link" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="check-error">
            <button class="primary">Check clicks</button>
        </form>
        <p id="check-error" class="error" role="alert" hidden></p>
        <div role="status">
            <div id="stats" hidden>
                <strong id="click-count"></strong> <span id="click-word"></span>
                <dl>
                    <dt>Last click</dt><dd id="last-click"></dd>
                    <dt>Works until</dt><dd id="stats-expiry"></dd>
                    <dt>Goes to</dt><dd id="stats-long-url"></dd>
                </dl>
            </div>
        </div>
    </div>
</section>
</main>
<script>${SCRIPT}</script>
</body>
</html>
`;
