const REPO = "Goot449/TunechiNeverLeft";
const HEARD_KEY = "tunechi-never-left-heard-v1";
const SORT_KEY = "tunechi-never-left-sort-v1";

let tracks = [];
let openSuggestions = [];
let activeFilter = "all";
let activeAlbum = "";
let activeView = "series";
// "series" = oldest first (the order Josh posted them); "recent" = newest first.
let activeSort = localStorage.getItem(SORT_KEY) === "recent" ? "recent" : "series";
const NO_ALBUM = "__none__";
let heard = new Set(JSON.parse(localStorage.getItem(HEARD_KEY) || "[]"));

const $ = (selector) => document.querySelector(selector);

// Hollywood Walk of Fame banner: Lil Wayne receives the first star of 2027 on
// Thursday, Jan 14, 2027 at 11:30am PT / 2:30pm ET. Date-aware so it never
// goes stale — "gets his star" before the day, "today" on Jan 14 (Pacific,
// where the ceremony is), and hidden entirely after.
function walkBannerText(now = new Date()) {
  const pacificDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
  if (pacificDate > "2027-01-14") return null;
  if (pacificDate === "2027-01-14") {
    return "Today: Lil Wayne receives his Hollywood Walk of Fame star at 11:30am PT / 2:30pm ET — watch live at walkoffame.com";
  }
  return "Lil Wayne gets his Hollywood Walk of Fame star Thursday, Jan 14 at 11:30am PT / 2:30pm ET — the first star of 2027, streaming live at walkoffame.com";
}

function renderWalkBanner() {
  const banner = $("#walk-banner");
  const text = walkBannerText();
  if (!banner || !text) return;
  $("#walk-banner-text").textContent = text;
  banner.hidden = false;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (quoted) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field.length || row.length) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }

  const [headers, ...records] = rows.filter((r) => r.some((value) => value.trim() !== ""));
  return records.map((record) =>
    Object.fromEntries(headers.map((header, index) => [header.trim(), (record[index] || "").trim()]))
  );
}

function youtubeId(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) return parsed.pathname.slice(1);
    return parsed.searchParams.get("v");
  } catch {
    return null;
  }
}

// Josh's on-screen series number (includes the #46.5 bonus entry, so it runs
// one behind the internal position from #47 on). Position stays the internal
// order for heard-progress and queues; series_number is what's displayed.
function displayNumber(track) {
  return track.series_number || String(track.position);
}

function formatDate(value) {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function saveHeard() {
  localStorage.setItem(HEARD_KEY, JSON.stringify([...heard]));
}

function renderStats() {
  $("#stat-total").textContent = tracks.length;
  $("#stat-youtube").textContent = tracks.filter((track) => track.youtube_url).length;
  $("#stat-apple").textContent = tracks.filter((track) => track.apple_music_url).length;
  $("#stat-heard").textContent = tracks.filter((track) => heard.has(track.instagram_url)).length;

  const heardCount = tracks.filter((track) => heard.has(track.instagram_url)).length;
  $("#progress-label").textContent = `${heardCount} of ${tracks.length} heard`;
  $("#progress-bar").style.width = tracks.length ? `${(heardCount / tracks.length) * 100}%` : "0";

  const latest = tracks[tracks.length - 1];
  if (latest) {
    $("#latest-track").innerHTML = `Latest addition: <strong>#${displayNumber(latest)} ${latest.artist} — ${latest.title}</strong> · Posted ${formatDate(latest.date)}`;
    $("#numbering-note").textContent =
      `${tracks.length} tracks · up to #${displayNumber(latest)} — numbers match Josh's on-screen numbering, including his #46.5 bonus entry (“Damn I'm Cold”), so the track count runs one ahead of the latest number.`;
  }
}

function renderQueues() {
  const container = $("#queues");
  container.replaceChildren();

  for (let start = 0; start < tracks.length; start += 50) {
    const chunk = tracks.slice(start, start + 50);
    const playable = chunk.filter((track) => youtubeId(track.youtube_url));
    const skipped = chunk.filter((track) => !youtubeId(track.youtube_url));
    const ids = playable.map((track) => youtubeId(track.youtube_url)).join(",");
    const part = Math.floor(start / 50) + 1;

    const link = document.createElement("a");
    link.className = "queue-card";
    link.href = `https://www.youtube.com/watch_videos?video_ids=${ids}`;
    link.target = "_blank";
    link.rel = "noopener";
    link.innerHTML = `
      <strong>Part ${part} · Tracks #${displayNumber(chunk[0])}–#${displayNumber(chunk[chunk.length - 1])}</strong>
      <span>${playable.length} videos in series order</span>
      ${skipped.length ? `<small>Skipped, no YouTube link yet: ${skipped.map((track) => `#${displayNumber(track)} ${track.title}`).join(", ")}</small>` : "<small>Every track in this part is included.</small>"}
    `;
    container.append(link);
  }
}

function albumYear(album) {
  const match = /\((\d{4})\)\s*$/.exec(album || "");
  return match ? Number(match[1]) : 9999;
}

function albumGroups(list) {
  const groups = new Map();
  for (const track of list) {
    const key = track.album || NO_ALBUM;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(track);
  }
  return [...groups.entries()].sort(([a], [b]) => {
    if (a === NO_ALBUM) return 1;
    if (b === NO_ALBUM) return -1;
    return albumYear(a) - albumYear(b) || a.localeCompare(b);
  });
}

function renderAlbumFilter() {
  const select = $("#album-filter");
  const counts = new Map();
  for (const track of tracks) {
    const key = track.album || NO_ALBUM;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const options = [...counts.entries()].sort(([a], [b]) => {
    if (a === NO_ALBUM) return 1;
    if (b === NO_ALBUM) return -1;
    return albumYear(a) - albumYear(b) || a.localeCompare(b);
  });
  select.replaceChildren();
  const all = document.createElement("option");
  all.value = "";
  all.textContent = `All albums & mixtapes (${tracks.length})`;
  select.append(all);
  for (const [album, count] of options) {
    const option = document.createElement("option");
    option.value = album;
    option.textContent = `${album === NO_ALBUM ? "No album/mixtape" : album} (${count})`;
    select.append(option);
  }
  select.value = activeAlbum;
}

function matchesFilter(track) {
  const query = $("#search").value.trim().toLowerCase();
  // A bare number (with or without #) searches Josh's series number exactly,
  // so "47" finds #47 and "46.5" finds the bonus entry.
  const numberQuery = /^#?(\d+(?:\.\d+)?)$/.exec(query);
  if (numberQuery) {
    if (displayNumber(track) !== numberQuery[1]) return false;
  } else {
    const haystack = `${track.title} ${track.artist} ${track.album || ""} #${displayNumber(track)}`.toLowerCase();
    if (query && !haystack.includes(query)) return false;
  }
  if (activeAlbum === NO_ALBUM && track.album) return false;
  if (activeAlbum && activeAlbum !== NO_ALBUM && track.album !== activeAlbum) return false;

  switch (activeFilter) {
    case "apple": return Boolean(track.apple_music_url);
    case "youtube": return Boolean(track.youtube_url);
    case "none": return !track.apple_music_url && !track.youtube_url;
    case "heard": return heard.has(track.instagram_url);
    case "unheard": return !heard.has(track.instagram_url);
    default: return true;
  }
}

function trackLink(label, href) {
  const link = document.createElement("a");
  link.textContent = label;
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener";
  return link;
}

function trackItem(track) {
    const item = document.createElement("li");
    item.className = `track${heard.has(track.instagram_url) ? " heard" : ""}`;
    item.id = `track-${track.position}`;
    item.dataset.instagramUrl = track.instagram_url;

    const position = document.createElement("div");
    position.className = "position";
    position.textContent = displayNumber(track);

    const body = document.createElement("div");
    const title = document.createElement("h3");
    title.className = "track-title";
    title.textContent = track.title;
    const meta = document.createElement("p");
    meta.className = "track-meta";
    meta.textContent = `${track.artist} · Posted ${formatDate(track.date)}`;
    // Album/mixtape shown as a tag pill, matching the Muse Space: gold
    // semibold text on a dark plum pill with a ◎ disc glyph, under the
    // artist/date line. Clicking it filters the list to that project.
    // Suppressed in group-by-album view, where the project is the header.
    let albumTag = null;
    if (track.album && activeView !== "album") {
      albumTag = document.createElement("button");
      albumTag.type = "button";
      albumTag.className = "album-tag";
      albumTag.setAttribute("aria-label", `Show only tracks from ${track.album}`);
      const icon = document.createElement("span");
      icon.className = "album-tag-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "◎";
      const name = document.createElement("span");
      name.className = "album-tag-name";
      name.textContent = track.album;
      albumTag.append(icon, name);
      albumTag.addEventListener("click", () => {
        activeAlbum = track.album;
        $("#album-filter").value = activeAlbum;
        renderTracks();
        document.querySelector("#tracks")?.scrollIntoView({ behavior: "smooth" });
      });
    }
    const links = document.createElement("div");
    links.className = "track-links";
    if (track.apple_music_url) links.append(trackLink("Apple Music", track.apple_music_url));
    if (track.youtube_url) links.append(trackLink("YouTube", track.youtube_url));
    if (!track.apple_music_url && !track.youtube_url) {
      const none = document.createElement("span");
      none.className = "no-link";
      none.textContent = "No confident Apple Music/YouTube link yet";
      links.append(none);
    }
    links.append(trackLink("Instagram reel", track.instagram_url));
    const fixButton = document.createElement("button");
    fixButton.type = "button";
    fixButton.className = "fix-button";
    fixButton.textContent = "Fix";
    fixButton.title = `Report a correction for track #${displayNumber(track)}`;
    fixButton.addEventListener("click", () => {
      const form = $("#correction-form");
      form.elements.track.value = `#${displayNumber(track)} — ${track.artist} — ${track.title}`;
      document.querySelector("#contribute")?.scrollIntoView({ behavior: "smooth" });
      form.elements.problem.focus({ preventScroll: true });
    });
    links.append(fixButton);
    if (albumTag) body.append(title, meta, albumTag, links);
    else body.append(title, meta, links);

    const label = document.createElement("label");
    label.className = "heard-control";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = heard.has(track.instagram_url);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) heard.add(track.instagram_url);
      else heard.delete(track.instagram_url);
      saveHeard();
      renderStats();
      renderTracks();
    });
    label.append(checkbox, document.createTextNode("Heard"));

    item.append(position, body, label);
    return item;
}

// Display order for the track list. Tracks are stored in series order
// (position ascending); "recent" simply reverses that, so the newest post
// (#147) is first and #1 last, with #46.5 between #47 and #46. Filtering,
// search, and grouping all operate on this ordered list, so they compose
// with the sort. Queues and heard progress always use series order.
function sortedTracks(list) {
  return activeSort === "recent" ? [...list].reverse() : list;
}

// "Queue visible" button in the filter section: builds a YouTube queue from
// exactly the tracks currently on screen — active search, album/link/heard
// filters, and sort — in displayed order, so filtering to one album/mixtape
// (or recent-first, or unheard, …) makes that playlist. Tracks without a
// YouTube link are skipped and called out. YouTube caps a queue link at 50
// videos and silently drops the rest, so over 50 the queue is split into
// labeled parts rather than truncated.
const QUEUE_CAP = 50;

function queueChunks(ids) {
  const chunks = [];
  for (let start = 0; start < ids.length; start += QUEUE_CAP) {
    chunks.push(ids.slice(start, start + QUEUE_CAP));
  }
  return chunks;
}

function renderQueueVisible(displayed) {
  const container = $("#queue-visible");
  if (!container) return;
  container.replaceChildren();

  const ids = displayed.map((track) => youtubeId(track.youtube_url)).filter(Boolean);
  const skipped = displayed.length - ids.length;

  if (!ids.length) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button small queue-visible-button";
    button.disabled = true;
    button.textContent = "▶ Queue visible (0)";
    const note = document.createElement("span");
    note.className = "queue-visible-note";
    note.textContent = displayed.length
      ? "None of the visible tracks has a YouTube link yet."
      : "No tracks visible — loosen the search/filter to build a queue.";
    container.append(button, note);
    return;
  }

  const chunks = queueChunks(ids);
  if (chunks.length > 1) {
    const label = document.createElement("span");
    label.className = "queue-visible-label";
    label.textContent = `▶ Queue visible (${ids.length}) — YouTube caps a queue at ${QUEUE_CAP}, so it's split into parts:`;
    container.append(label);
  }
  chunks.forEach((chunk, index) => {
    const link = document.createElement("a");
    link.className = "button small primary queue-visible-button";
    link.href = `https://www.youtube.com/watch_videos?video_ids=${chunk.join(",")}`;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = chunks.length > 1
      ? `Part ${index + 1} (${chunk.length})`
      : `▶ Queue visible (${ids.length})`;
    link.title = "Open a YouTube queue of the currently visible tracks, in displayed order";
    container.append(link);
  });
  if (skipped) {
    const note = document.createElement("span");
    note.className = "queue-visible-note";
    note.textContent = `${skipped} visible track${skipped === 1 ? "" : "s"} skipped — no YouTube link yet.`;
    container.append(note);
  }
}

function renderTracks() {
  const list = $("#track-list");
  const visible = sortedTracks(tracks.filter(matchesFilter));
  list.replaceChildren();

  // The queue follows what's actually on screen: in group-by-album view
  // that's group order with tracks in sort order within each group.
  const displayed = activeView === "album"
    ? albumGroups(visible).flatMap(([, group]) => group)
    : visible;
  renderQueueVisible(displayed);

  if (activeView === "album") {
    for (const [album, group] of albumGroups(visible)) {
      const header = document.createElement("li");
      header.className = "album-group-head";
      const name = document.createElement("h3");
      name.textContent = album === NO_ALBUM ? "No album/mixtape" : album;
      const count = document.createElement("span");
      const total = tracks.filter((track) => (track.album || NO_ALBUM) === album).length;
      count.textContent = group.length === total
        ? `${total} track${total === 1 ? "" : "s"} in the series`
        : `${group.length} of ${total} tracks shown`;
      header.append(name, count);
      list.append(header);
      for (const track of group) list.append(trackItem(track));
    }
  } else {
    for (const track of visible) list.append(trackItem(track));
  }

  const sortLabel = activeSort === "recent" ? "recent first" : "series order";
  $("#result-count").textContent =
    `Showing ${visible.length} of ${tracks.length} tracks · ${sortLabel}` +
    (activeView === "album" && activeSort === "recent" ? " within each album/mixtape" : "");
  $("#tracks-eyebrow").textContent =
    activeView === "album" ? "Grouped by album/mixtape" : activeSort === "recent" ? "Recent first" : "Series order";
  $("#empty-state").hidden = visible.length !== 0;
  renderStats();
}

async function renderSuggestions() {
  const container = $("#suggestions");
  try {
    const response = await fetch(
      `https://api.github.com/repos/${REPO}/issues?state=open&per_page=100&sort=created&direction=desc`,
      { headers: { Accept: "application/vnd.github+json" } }
    );
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    const issues = await response.json();
    const suggestions = issues
      .filter((issue) => !issue.pull_request)
      .filter((issue) =>
        issue.title.startsWith("[Suggestion]") ||
        (issue.body || "").includes("<!-- tunechi-suggestion -->") ||
        (issue.labels || []).some((label) => label.name === "song-suggestion")
      )
      .map((issue) => ({
        ...issue,
        votes: issue.reactions?.["+1"] || 0,
        cleanTitle: issue.title.replace(/^\[Suggestion\]\s*/i, "")
      }))
      .sort((a, b) => b.votes - a.votes || new Date(b.created_at) - new Date(a.created_at));
    openSuggestions = suggestions;

    container.replaceChildren();
    if (!suggestions.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "No open suggestions yet. Be the first to put a song on the board.";
      container.append(empty);
      return;
    }

    for (const suggestion of suggestions) {
      const link = document.createElement("a");
      link.className = "suggestion";
      link.href = suggestion.html_url;
      link.target = "_blank";
      link.rel = "noopener";

      const text = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = suggestion.cleanTitle;
      const meta = document.createElement("span");
      meta.textContent = `Suggested by @${suggestion.user.login} · Tap to vote with 👍 on GitHub`;
      text.append(title, meta);

      const votes = document.createElement("div");
      votes.className = "votes";
      const count = document.createElement("b");
      count.textContent = suggestion.votes;
      const label = document.createElement("span");
      label.textContent = suggestion.votes === 1 ? "vote" : "votes";
      votes.append(count, label);

      link.append(text, votes);
      container.append(link);
    }
  } catch (error) {
    container.innerHTML = `<p class="muted">Couldn't load the leaderboard from GitHub right now. You can still <a href="https://github.com/${REPO}/issues" target="_blank" rel="noopener">browse and vote on suggestions on GitHub</a>.</p>`;
  }
}

async function init() {
  try {
    const response = await fetch("data/tracks.csv");
    if (!response.ok) throw new Error(`Track data returned ${response.status}`);
    tracks = parseCsv(await response.text())
      .map((track) => ({ ...track, position: Number(track.position) }))
      .sort((a, b) => a.position - b.position);
    renderQueues();
    renderAlbumFilter();
    renderTracks();
  } catch (error) {
    $("#result-count").textContent = "Couldn't load the track list. Please refresh, or check the data file on GitHub.";
  }
  renderSuggestions();
}

$("#search").addEventListener("input", renderTracks);
$("#album-filter").addEventListener("change", (event) => {
  activeAlbum = event.target.value;
  renderTracks();
});
$("#sort-order").value = activeSort;
$("#sort-order").addEventListener("change", (event) => {
  activeSort = event.target.value === "recent" ? "recent" : "series";
  localStorage.setItem(SORT_KEY, activeSort);
  renderTracks();
});
document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => {
    activeView = button.dataset.view;
    document.querySelectorAll("[data-view]").forEach((item) =>
      item.classList.toggle("active", item === button)
    );
    renderTracks();
  });
});
document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((item) =>
      item.classList.toggle("active", item === button)
    );
    renderTracks();
  });
});
$("#next-unheard").addEventListener("click", () => {
  const next = tracks.find((track) => !heard.has(track.instagram_url));
  if (!next) return;
  activeFilter = "all";
  activeAlbum = "";
  $("#album-filter").value = "";
  activeView = "series";
  document.querySelectorAll("[data-view]").forEach((item) =>
    item.classList.toggle("active", item.dataset.view === "series")
  );
  $("#search").value = "";
  document.querySelectorAll("[data-filter]").forEach((item) =>
    item.classList.toggle("active", item.dataset.filter === "all")
  );
  renderTracks();
  document.querySelector(`#track-${next.position}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
});

$("#export-progress").addEventListener("click", () => {
  const payload = {
    format: "tunechi-never-left-progress-v1",
    exportedAt: new Date().toISOString(),
    heardInstagramUrls: [...heard]
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "tunechi-never-left-progress.json";
  link.click();
  URL.revokeObjectURL(url);
});

$("#import-progress").addEventListener("change", async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  try {
    const payload = JSON.parse(await file.text());
    const urls = Array.isArray(payload) ? payload : payload.heardInstagramUrls;
    if (!Array.isArray(urls)) throw new Error("Unrecognized progress file");
    heard = new Set(urls.filter((url) => typeof url === "string"));
    saveHeard();
    renderTracks();
  } catch {
    alert("That progress file couldn't be imported.");
  } finally {
    event.target.value = "";
  }
});

$("#reset-progress").addEventListener("click", () => {
  if (!confirm("Reset your heard checkmarks on this browser?")) return;
  heard = new Set();
  saveHeard();
  renderTracks();
});

renderWalkBanner();
init();


function normalizeText(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function issueFormUrl(template, title, fields) {
  const params = new URLSearchParams({ template, title, ...fields });
  return `https://github.com/${REPO}/issues/new?${params.toString()}`;
}

$("#suggestion-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const artist = form.elements.artist.value.trim();
  const title = form.elements.title.value.trim();
  const warning = $("#suggestion-warning");
  const wanted = normalizeText(`${artist} ${title}`);
  const inSeries = tracks.find((track) => normalizeText(`${track.artist} ${track.title}`) === wanted);
  const alreadySuggested = openSuggestions.find((suggestion) => normalizeText(suggestion.cleanTitle) === wanted);
  if (inSeries) {
    warning.textContent = `That song is already #${displayNumber(inSeries)} in the series, so it doesn't need a suggestion.`;
    return;
  }
  if (alreadySuggested) {
    warning.innerHTML = `That song is already on the board — <a href="${alreadySuggested.html_url}" target="_blank" rel="noopener">vote for the existing suggestion</a> instead.`;
    return;
  }
  warning.textContent = "";
  const url = issueFormUrl("suggest-song.yml", `[Suggestion] ${artist} — ${title}`, {
    artist,
    song_title: title,
    link: form.elements.link.value.trim(),
    why: form.elements.why.value.trim()
  });
  window.open(url, "_blank", "noopener");
});

$("#correction-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const track = form.elements.track.value.trim();
  const url = issueFormUrl("correction.yml", `[Correction] ${track}`, {
    track,
    problem: form.elements.problem.value.trim(),
    fix: form.elements.fix.value.trim(),
    evidence: form.elements.evidence.value.trim()
  });
  window.open(url, "_blank", "noopener");
});
