const repository = "mntbliss/leaftube-";
const shownReleases = 5;
const $ = selector => document.querySelector(selector);

// so theme of the page matches theme of the player
function showPageTheme(name) {
  document.documentElement.dataset.theme = name;
  for (const button of document.querySelectorAll("[data-pick]"))
    button.setAttribute("aria-pressed", button.dataset.pick === name);
  $("#shot").src = `screenshots/${name}.webp`;
  $("#shot").alt = `leaftube home in the ${name.replace("-", " ")} theme`;
  chessboard.draw();
}

// new theme doesn need to wait for a screenshot
addEventListener("load", () => {
  for (const button of document.querySelectorAll(".names [data-pick]"))
    new Image().src = `screenshots/${button.dataset.pick}.webp`;
});

// hyprland type shit (window under the mouse is the active outlimed)
const windows = [...document.querySelectorAll("main .window")];
function activateWindow(event) {
  const next = event.target.closest?.("main .window");
  if (!next || next.classList.contains("active")) return;
  for (const other of windows) other.classList.toggle("active", other === next);
}
document.addEventListener("pointerover", activateWindow);
document.addEventListener("focusin", activateWindow);

// top bar update on scroll (header)
const spots = [...document.querySelectorAll("[data-spot]")];
let isScrollPending = false;
function showSpot() {
  isScrollPending = false;
  // At the end of the page the last windows cannot reach the top.
  const isEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const limit = innerHeight * (isEnd ? 0.9 : 0.4);
  let current = spots[0],
    currentTop = -Infinity;
  for (const spot of spots) {
    const top = spot.getBoundingClientRect().top;
    // Two windows can be next to each other, then the first one counts, or the one that was asked for.
    if (top > limit || (top === currentTop && spot.dataset.spot !== location.hash)) continue;
    current = spot;
    currentTop = top;
  }
  for (const link of document.querySelectorAll(".bar nav a")) {
    const isCurrent = link.getAttribute("href") === current.dataset.spot;
    if (!isCurrent) {
      link.removeAttribute("aria-current");
      continue;
    }
    link.setAttribute("aria-current", "true");
    link.parentElement.style.setProperty("--pill-left", link.offsetLeft + "px");
    link.parentElement.style.setProperty("--pill-width", link.offsetWidth + "px");
  }
}
addEventListener(
  "scroll",
  () => {
    if (isScrollPending) return;
    isScrollPending = true;
    requestAnimationFrame(showSpot);
  },
  { passive: true },
);
addEventListener("hashchange", showSpot);
new ResizeObserver(showSpot).observe($(".bar nav"));

function showClock() {
  $("#clock").textContent = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}
showClock();
setInterval(showClock, 5000);

// GitHub allows 60 questions per hour, so we cache for 10mins
async function askGitHub(path) {
  const key = "github:" + path;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (saved && Date.now() - saved.time < 600_000) return saved.answer;
  } catch {
    /* the storage can be switched off */
  }
  const response = await fetch(`https://api.github.com/repos/${repository}${path}`);
  if (!response.ok) throw new Error("github said " + response.status);
  const answer = await response.json();
  try {
    sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), answer }));
  } catch {
    /* same here */
  }
  return answer;
}

function element(name, className, ...children) {
  const result = document.createElement(name);
  if (className) result.className = className;
  result.append(...children);
  return result;
}

// Release notes are written in markdown. Pictures are left out, everything else becomes plain text, links and code.
function noteLines(body) {
  return (body ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .split(/\r?\n/)
    .map(line => line.replace(/^\s*>\s?/, "").trim())
    .filter(line => line && !/^\[![A-Z]+\]$/.test(line));
}

const withoutMarks = text =>
  text
    .replace(/^(?:[-*+]|#+)\s+/, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*]/g, "");

function noteText(text) {
  const parts = [];
  let end = 0;
  for (const match of text.matchAll(/`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g)) {
    parts.push(text.slice(end, match.index));
    end = match.index + match[0].length;
    if (match[1]) parts.push(element("code", "", match[1]));
    else if (match[4]) parts.push(match[4]);
    else if (/^https?:\/\//.test(match[3])) {
      const link = element("a", "", match[2]);
      link.href = match[3];
      parts.push(link);
    } else parts.push(match[2]);
  }
  parts.push(text.slice(end));
  return parts;
}

function createRelease(release) {
  const lines = noteLines(release.body);
  const date = new Date(release.published_at).toLocaleDateString("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const notes = element("div");
  for (const line of lines) {
    const item = line.match(/^[-*+]\s+(.+)/);
    if (!item) {
      notes.append(element("p", "", ...noteText(line.replace(/^#+\s+/, ""))));
      continue;
    }
    if (notes.lastElementChild?.tagName !== "UL") notes.append(element("ul"));
    notes.lastElementChild.append(element("li", "", ...noteText(item[1])));
  }
  return element(
    "details",
    "",
    element(
      "summary",
      "",
      element("span", "version", release.tag_name),
      element("span", "release-first", withoutMarks(lines[0] ?? "")),
      element("span", "release-date", date),
    ),
    notes,
  );
}

function showDownload(release) {
  const files = release.assets ?? [];
  const file =
    files.find(asset => /setup.*\.(exe|msi)$/i.test(asset.name)) ??
    files.find(asset => /\.(exe|msi|zip)$/i.test(asset.name));
  if (file) $("[data-download]").href = file.browser_download_url;
  $("[data-version]").textContent =
    release.tag_name + (file ? `, ${Math.round(file.size / 1e6)} MB` : "") + ", windows 10 and 11";
}

askGitHub("")
  .then(({ stargazers_count: count }) => {
    $("[data-stars] b").textContent = count.toLocaleString("en");
    $("[data-stars]").hidden = false;
    $(".github").setAttribute("aria-label", `github, ${count} stars`);
  })
  .catch(() => {
    /* the button works without a number */
  });

askGitHub("/releases?per_page=20")
  .then(answer => {
    const releases = answer.filter(release => !release.draft && !release.prerelease);
    if (releases.length === 0) return;
    showDownload(releases[0]);
    $("#releases").replaceChildren(...releases.slice(0, shownReleases).map(createRelease));
  })
  .catch(() => {
    /* the links to github stay */
  });
