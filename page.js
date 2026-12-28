const repository = "mntbliss/leaftube-";
const shownReleases = 5;
const $ = selector => document.querySelector(selector);

// The wave on the left shows how far down the page you are.
const pageWave = createWave($("#page-wave"));
let isScrollPending = false;
function showScroll() {
  isScrollPending = false;
  const room = document.documentElement.scrollHeight - innerHeight;
  pageWave.set(room > 0 ? scrollY / room : 0);
}
addEventListener("scroll", () => {
  if (isScrollPending) return;
  isScrollPending = true;
  requestAnimationFrame(showScroll);
}, { passive: true });
new ResizeObserver(showScroll).observe(document.body);

$("#shot-picker").addEventListener("click", event => {
  const button = event.target.closest("[data-shot]");
  if (!button) return;
  for (const other of button.parentElement.children) other.setAttribute("aria-pressed", other === button);
  $("#shot").src = `screenshots/${button.dataset.shot}.webp`;
  $("#shot").alt = `leaftube home in the ${button.textContent.trim()} theme`;
});

// GitHub allows 60 questions an hour, so an answer is kept for ten minutes.
async function askGitHub(path) {
  const key = "github:" + path;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (saved && Date.now() - saved.time < 600_000) return saved.answer;
  } catch { /* the storage can be switched off */ }
  const response = await fetch(`https://api.github.com/repos/${repository}${path}`);
  if (!response.ok) throw new Error("github said " + response.status);
  const answer = await response.json();
  try { sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), answer })); } catch { /* same here */ }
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
  return (body ?? "").replace(/<[^>]*>/g, "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").split(/\r?\n/)
    .map(line => line.replace(/^\s*>\s?/, "").trim())
    .filter(line => line && !/^\[![A-Z]+\]$/.test(line));
}

const withoutMarks = text => text.replace(/^(?:[-*+]|#+)\s+/, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[`*]/g, "");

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

function createRelease(release, isOpen) {
  const lines = noteLines(release.body);
  const date = new Date(release.published_at).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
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
  const row = element("details", "",
    element("summary", "",
      element("span", "version", release.tag_name),
      element("span", "release-first", withoutMarks(lines[0] ?? "")),
      element("span", "release-date", date)),
    notes);
  row.open = isOpen;
  return row;
}

function showDownload(release) {
  const files = release.assets ?? [];
  const file = files.find(asset => /setup.*\.(exe|msi)$/i.test(asset.name)) ?? files.find(asset => /\.(exe|msi|zip)$/i.test(asset.name));
  if (file) $("[data-download]").href = file.browser_download_url;
  $("[data-version]").textContent = release.tag_name + (file ? `, ${Math.round(file.size / 1e6)} MB` : "") + ", windows 10 and 11";
  // The page shows version 2. This goes away by itself once that is the newest release.
  $("[data-new-look]").hidden = parseInt(release.tag_name.replace(/^\D+/, "")) >= 2;
}

askGitHub("").then(({ stargazers_count: count }) => {
  $("[data-stars] b").textContent = count.toLocaleString("en");
  $("[data-stars]").hidden = false;
}).catch(() => { /* the button works without a number */ });

askGitHub("/releases?per_page=20").then(answer => {
  const releases = answer.filter(release => !release.draft && !release.prerelease);
  if (releases.length === 0) return;
  showDownload(releases[0]);
  $("#releases").replaceChildren(...releases.slice(0, shownReleases).map((release, index) => createRelease(release, index === 0)));
}).catch(() => { /* the links to github stay */ });
