const STORAGE_KEY = "ff_teams_data";
const OVERLAY_TITLE_KEY = "ff_overlay_title";
const ROSTER_ONLY_IMPORTED_KEY = "ff_roster_only_imported";
const MAX_TEAMS = 12;
const MAX_BG_TEAMS = 18;

(function setupBackToChoiceRedirect() {
  const BACK_REDIRECT_KEY = "ff_back_to_b_ts";
  const page = (window.location.pathname.split("/").pop() || "").toLowerCase();
  const isStandingsView = page === "bg.html" || page === "standings.html" || page === "ver.html";
  const isIndexPage = page === "index.html" || page === "";

  if (isIndexPage) {
    const checkRedirectToB = () => {
      try {
        const ts = parseInt(sessionStorage.getItem(BACK_REDIRECT_KEY) || "0", 10);
        sessionStorage.removeItem(BACK_REDIRECT_KEY);
        if (ts && Date.now() - ts < 3000) {
          window.location.replace("b.html");
        }
      } catch (e) {}
    };
    checkRedirectToB();
    window.addEventListener("pageshow", checkRedirectToB);
    return;
  }

  if (!isStandingsView) return;

  try {
    sessionStorage.removeItem(BACK_REDIRECT_KEY);
  } catch (e) {}

  let explicitNav = false;
  window.__ffMarkExplicitNav = () => { explicitNav = true; };

  document.addEventListener("click", (ev) => {
    if (ev.target && ev.target.closest(".upload-btn")) {
      explicitNav = true;
    }
  }, true);

  let gestureArmed = false;
  const pushBackState = () => {
    try {
      history.pushState({ ffBackToB: true }, "", window.location.href);
    } catch (e) {}
  };

  pushBackState();
  const armOnGesture = () => {
    if (gestureArmed) return;
    gestureArmed = true;
    pushBackState();
  };
  window.addEventListener("pointerdown", armOnGesture, { once: true, passive: true });
  window.addEventListener("keydown", armOnGesture, { once: true, passive: true });

  window.addEventListener("popstate", () => {
    explicitNav = true;
    try {
      sessionStorage.removeItem(BACK_REDIRECT_KEY);
    } catch (e) {}
    window.location.replace("b.html");
  });

  window.addEventListener("pagehide", () => {
    if (explicitNav) return;
    try {
      sessionStorage.setItem(BACK_REDIRECT_KEY, String(Date.now()));
    } catch (e) {}
  });
})();

function loadOverlayTitleData() {
  try {
    return JSON.parse(localStorage.getItem(OVERLAY_TITLE_KEY) || "{}") || {};
  } catch (err) {
    return {};
  }
}

function saveOverlayTitleData(titleData) {
  if (!titleData || (!titleData.main && !titleData.sub)) return;
  localStorage.setItem(OVERLAY_TITLE_KEY, JSON.stringify({
    main: titleData.main || "",
    sub: titleData.sub || ""
  }));
}

function applyStoredTitleToInputs() {
  const stored = loadOverlayTitleData();
  const ui = document.getElementById("userInput");
  const ve = document.querySelector(".title-esports");
  const vp = document.querySelector(".title-phase");

  if (ui && ui.type !== "hidden" && stored.main) {
    ui.value = stored.main;
  }
  if (ve && stored.main) {
    ve.value = stored.main;
  }
  if (vp && stored.sub) {
    vp.value = stored.sub;
  }
}

function attachOverlayTitleListeners() {
  const ui = document.getElementById("userInput");
  const ve = document.querySelector(".title-esports");
  const vp = document.querySelector(".title-phase");

  if (ui) {
    ui.addEventListener("input", () => {
      saveOverlayTitleData({ main: ui.value.trim(), sub: loadOverlayTitleData().sub || "" });
    });
  }

  if (ve || vp) {
    const update = () => {
      saveOverlayTitleData({
        main: ve ? ve.value.trim() : "",
        sub: vp ? vp.value.trim() : ""
      });
    };
    if (ve) ve.addEventListener("input", update);
    if (vp) vp.addEventListener("input", update);
  }

  window.addEventListener("storage", (event) => {
    if (event.key === OVERLAY_TITLE_KEY) {
      applyStoredTitleToInputs();
    }
  });
}

/* ==============================
   UPLOAD PAGE (index.html)
============================== */

/* ==============================
   SIMPLE WEBSITE PASSWORD PROTECTION
============================== */

// const WEBSITE_PASSWORD = "secret123";

// (function () {

//   // Prevent repeated asking during same session
//   const accessGranted = sessionStorage.getItem("ff_access");

//   if (accessGranted === "true") return;

//   const enteredPassword = prompt("Enter Website Password");

//   if (enteredPassword === WEBSITE_PASSWORD) {

//     sessionStorage.setItem("ff_access", "true");

//   } else {

//     document.body.innerHTML = `
//       <div style="
//         height:100vh;
//         display:flex;
//         justify-content:center;
//         align-items:center;
//         background:black;
//         color:white;
//         font-family:Arial;
//         flex-direction:column;
//       ">
//         <h1>ACCESS DENIED</h1>
//         <p>Incorrect Password</p>
//       </div>
//     `;

//     throw new Error("Access Denied");
//   }

// })();


async function proceed() {
  const fileInput = document.getElementById("logFile");

  if (!fileInput.files.length) {
    alert("Please upload a log file");
    return;
  }

  const files = Array.from(fileInput.files);

  const readFileText = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsText(file);
    });

  // Process files one by one and save a new Supabase row for each uploaded file
  for (let i = 0; i < files.length; i++) {
    try {
      const text = await readFileText(files[i]);
      processLogAndStore(text);

      if (window.ffRefreshLiveSessionFromCurrentStandings) {
        const refreshResult = window.ffRefreshLiveSessionFromCurrentStandings();
        if (refreshResult && refreshResult._sbPromise) {
          try {
            await refreshResult._sbPromise;
          } catch (e) {}
        }
      }
    } catch (err) {
      console.error("Error reading file:", files[i].name, err);
    }
  }

  window.location.href = "b.html";
}

function processMVP(text) {
  const MVP_KEY = "ff_mvp_players";
  if (!text || typeof text !== "string") return {};

  const lines = text.split("\n");
  let players = {};
  try {
    players = JSON.parse(localStorage.getItem(MVP_KEY) || "{}") || {};
  } catch (e) {
    players = {};
  }

  let currentTeamRank = 999;
  let currentTeamName = "UNKNOWN TEAM";

  lines.forEach(rawLine => {
    const line = rawLine.trim();

    if (line.startsWith("TeamName:")) {
      const teamMatch = line.match(/TeamName:\s(.+?)\s+Rank:/i) || line.match(/TeamName:\s(.+?)\s/i);
      const rankMatch = line.match(/Rank:\s+(\d+)/i) || line.match(/RankScore:\s*(\d+)/i);
      if (teamMatch) currentTeamName = teamMatch[1].trim();
      if (rankMatch) currentTeamRank = parseInt(rankMatch[1], 10);
      return;
    }

    if (line.startsWith("NAME:")) {
      const nameMatch = line.match(/NAME:\s(.+?)\s+ID:/i) || line.match(/NAME:\s(.+?)$/i);
      const killMatch = line.match(/KILL:\s+(\d+)/i) || line.match(/KILLS:\s*(\d+)/i);
      if (!nameMatch || !killMatch) return;

      const playerName = nameMatch[1].trim();
      const kills = parseInt(killMatch[1], 10);

      if (!players[playerName]) {
        players[playerName] = { name: playerName, team: currentTeamName, kills: 0, bestTeamRank: currentTeamRank };
      }
      players[playerName].kills += kills;
      players[playerName].team = currentTeamName;
      players[playerName].bestTeamRank = Math.min(players[playerName].bestTeamRank || 999, currentTeamRank);
    }
  });

  localStorage.setItem(MVP_KEY, JSON.stringify(players));
  return players;
}
window.processMVP = processMVP;

document.addEventListener("DOMContentLoaded", () => {
  const rosterOnlyButton = document.querySelector(".roster-only-button");
  if (rosterOnlyButton && sessionStorage.getItem(ROSTER_ONLY_IMPORTED_KEY) === "1") {
    rosterOnlyButton.hidden = true;
  }
});

/* ==============================
   PROCESS LOG + MERGE DATA
   + AUTO BOOYAH
============================== */
function parseTeamRostersFromLog(text) {
  const rosters = Object.create(null);
  let currentTeam = "";

  text.split("\n").forEach(rawLine => {
    const line = rawLine.trim();
    const teamMatch = line.match(/^TeamName:\s*(.+?)\s+Rank(?:Score)?\s*:/i);
    if (teamMatch) {
      currentTeam = teamMatch[1].trim().toUpperCase();
      if (!rosters[currentTeam]) rosters[currentTeam] = [];
      return;
    }

    if (!currentTeam) return;
    const playerMatch = line.match(/^NAME:\s*(.+?)(?:\s+ID:|$)/i);
    if (!playerMatch) return;

    const playerName = playerMatch[1].trim();
    if (!playerName) return;

    const roster = rosters[currentTeam];
    const normalizedName = normalizeRosterName(playerName);
    if (!roster.some(name => normalizeRosterName(name) === normalizedName)) {
      roster.push(playerName);
    }
  });

  return rosters;
}

function normalizeRosterName(value) {
  return String(value || "").normalize("NFKC").toLowerCase();
}

function normalizeRosterTeam(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function mergeTeamRostersIntoStandings(teamsData, rosters) {
  let updatedTeams = 0;

  Object.entries(rosters).forEach(([name, roster]) => {
    const team = teamsData[name] || Object.values(teamsData).find(item =>
      item && normalizeRosterTeam(item.name) === normalizeRosterTeam(name)
    );
    if (!team || !roster.length) return;

    const savedRoster = Array.isArray(team.players) ? team.players : [];
    const combinedRoster = roster.length >= 4 ? roster : [...roster, ...savedRoster];
    const uniqueRoster = [];
    const seenNames = new Set();
    combinedRoster.forEach(playerName => {
      const key = normalizeRosterName(playerName);
      if (!seenNames.has(key) && uniqueRoster.length < 4) {
        seenNames.add(key);
        uniqueRoster.push(playerName);
      }
    });
    team.players = uniqueRoster;
    updatedTeams++;
  });

  return updatedTeams;
}

function processLogAndStore(text) {
  const lines = text.split("\n");
  let teamsData = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  const teamRosters = parseTeamRostersFromLog(text);

  let booyahGiven = false;

  // also build MVP ranking data from the same uploaded log
  try {
    processMVP(text);
  } catch (err) {
    console.warn("MVP parse failed", err);
  }

  lines.forEach(rawLine => {
    const line = rawLine.trim();
    if (!line.startsWith("TeamName:")) return;

    const nameMatch = line.match(/TeamName:\s(.+?)\sRank/i);
    const killMatch = line.match(/KillScore:\s(\d+)/i);
    const rankMatch = line.match(/RankScore:\s(\d+)/i);
    const totalMatch = line.match(/TotalScore:\s(\d+)/i);

    if (!nameMatch || !killMatch || !rankMatch || !totalMatch) return;

    const name = nameMatch[1].trim().toUpperCase();
    

    if (!teamsData[name]) {
      teamsData[name] = {
        name,
        booyah: 0,
        games: 0,
        kills: 0,
        pos: 0,
        total: 0
      };
    }

    const kills = +killMatch[1];
    const pos = +rankMatch[1];
    const total = +totalMatch[1];

    teamsData[name].games += 1;
    teamsData[name].kills += kills;
    teamsData[name].pos += pos;
    teamsData[name].total += total;

    if (pos === 12 && !booyahGiven) {
      teamsData[name].booyah += 1;
      booyahGiven = true;
    }
  });

  mergeTeamRostersIntoStandings(teamsData, teamRosters);

  localStorage.setItem(STORAGE_KEY, JSON.stringify(teamsData));
}

async function importRostersOnly() {
  const fileInput = document.getElementById("logFile");
  if (!fileInput || !fileInput.files.length) {
    alert("Please select the match log file(s) first.");
    return;
  }

  const teamsData = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  if (!Object.keys(teamsData).length) {
    alert("Upload the standings logs first. This option only imports player names and does not add points.");
    return;
  }

  let updatedTeams = 0;
  for (const file of Array.from(fileInput.files)) {
    try {
      const text = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = event => resolve(event.target.result);
        reader.onerror = reject;
        reader.readAsText(file);
      });
      updatedTeams += mergeTeamRostersIntoStandings(teamsData, parseTeamRostersFromLog(text));
    } catch (error) {
      console.error("Could not read roster data from file:", file.name, error);
    }
  }

  if (!updatedTeams) {
    alert("No uploaded player names matched the teams in the current standings.");
    return;
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(teamsData));
  const refreshResult = window.ffRefreshLiveSessionFromCurrentStandings
    ? window.ffRefreshLiveSessionFromCurrentStandings()
    : null;
  if (refreshResult && refreshResult._sbPromise) {
    await refreshResult._sbPromise;
  }

  sessionStorage.setItem(ROSTER_ONLY_IMPORTED_KEY, "1");
  const rosterOnlyButton = document.querySelector(".roster-only-button");
  if (rosterOnlyButton) rosterOnlyButton.hidden = true;

  alert(`Player names updated for ${updatedTeams} team(s). Standings points were not changed.`);
  window.location.href = "b.html";
}



/* ==============================
   STANDINGS PAGE
============================== */
document.addEventListener("DOMContentLoaded", () => {

  const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (!data || Object.keys(data).length === 0) {
  alert("No data found. Please upload a file first.");
  return;
}


  const teams = Object.values(data).sort((a, b) => {

  // 1️⃣ TOTAL POINTS (highest first)
  if (b.total !== a.total) {
    return b.total - a.total;
  }

  // 2️⃣ BOOYAH COUNT (official FF tiebreaker)
  if ((b.booyah || 0) !== (a.booyah || 0)) {
    return (b.booyah || 0) - (a.booyah || 0);
  }

  // 3️⃣ ELIMINATIONS (kills)
  if (b.kills !== a.kills) {
    return b.kills - a.kills;
  }

  return 0;
});


  /* =====================
     NORMAL (standings.html)
  ===================== */
  const table = document.getElementById("tableBody");
  if (table) {
    table.innerHTML = "";
    teams.slice(0, MAX_TEAMS).forEach((t, i) => {
      table.innerHTML += `
        <div class="row">
          <div class="cell-rank">${i + 1}</div>
          <div class="cell-team">${t.name}</div>
          <div class="cell-stat">${t.booyah || 0}</div>
          <div class="cell-stat">${t.kills}</div>
          <div class="cell-stat">${t.pos}</div>
          <div class="cell-stat">${t.total}</div>
        </div>
      `;
    });
  }

  /* =====================
     VER VIEW (ver.html) & 18-TEAM VIEW (bg.html)
  ===================== */
  const renderVerRow = (t, rank, container, showBooyah = false) => {
    const rowClass = rank === 1 ? "ver-row rank-first" : "ver-row";
    const booyahCell = showBooyah ? `<div class="ver-stat">${t.booyah || 0}</div>` : "";
    container.innerHTML += `
      <div class="${rowClass}">
        <div class="ver-rank"><span>${rank}</span></div>
        <div class="ver-bar">
          <div class="ver-team">${t.name}</div>
          ${booyahCell}
          <div class="ver-stat">${t.kills}</div>
          <div class="ver-stat">${t.pos}</div>
          <div class="ver-stat">${t.total}</div>
        </div>
      </div>
    `;
  };

  const verLeft = document.getElementById("verLeftTable");
  const verRight = document.getElementById("verRightTable");

  if (verLeft && verRight) {
    verLeft.innerHTML = "";
    verRight.innerHTML = "";

    const verTeams = teams.slice(0, MAX_TEAMS);
    const verLeftTeams = verTeams.slice(0, 6);
    const verRightTeams = verTeams.slice(6, 12);

    verLeftTeams.forEach((t, i) => renderVerRow(t, i + 1, verLeft));
    verRightTeams.forEach((t, i) => renderVerRow(t, i + 7, verRight));
  }

  /* =====================
     HORIZONTAL 18 TEAMS (bg.html)
  ===================== */
  const left = document.getElementById("leftTable");
  const right = document.getElementById("rightTable");

  if (left && right) {
    left.innerHTML = "";
    right.innerHTML = "";

    const safeTeams = teams.slice(0, MAX_BG_TEAMS);
    const leftCount = Math.ceil(safeTeams.length / 2);
    const leftTeams = safeTeams.slice(0, leftCount);
    const rightTeams = safeTeams.slice(leftCount);

    leftTeams.forEach((t, i) => renderVerRow(t, i + 1, left, true));
    rightTeams.forEach((t, i) => renderVerRow(t, leftCount + i + 1, right, true));
  }


  /* DOWNLOAD BUTTON */
  const downloadBtn = document.getElementById("downloadBtn");
  if (downloadBtn) {
    downloadBtn.onclick = downloadImage;
  }

  /* UPLOAD MORE BUTTON */
  const uploadMoreBtn = document.getElementById("uploadMoreBtn");
  if (uploadMoreBtn) {
    uploadMoreBtn.onclick = () => {
      window.location.href = "index.html";
    };
  }

  /* RESET BUTTON */
  const resetBtn = document.getElementById("resetBtn");
  if (resetBtn) {
    resetBtn.onclick = resetStandings;
  }

  applyStoredTitleToInputs();
  attachOverlayTitleListeners();
});

/* ==============================
   DOWNLOAD IMAGE
============================== */
function createDiagonalBgDataUrl(width, height, options = {}) {
  const {
    angleDeg = 130,
    spacing = 18,
    lineWidth = 2.2,
    lineColor = "rgba(24, 67, 103, 0.095)",
    radialHighlight = false
  } = options;

  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);

  const rad = (angleDeg * Math.PI) / 180;
  const gx = Math.sin(rad);
  const gy = -Math.cos(rad);
  const px = -gy;
  const py = gx;

  const diag = Math.hypot(width, height);
  const cx = width / 2;
  const cy = height / 2;

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let d = -diag; d <= diag; d += spacing) {
    const ox = cx + gx * d;
    const oy = cy + gy * d;
    ctx.moveTo(ox - px * diag, oy - py * diag);
    ctx.lineTo(ox + px * diag, oy + py * diag);
  }
  ctx.stroke();

  if (radialHighlight) {
    const rx = width * 0.52;
    const ry = height * 0.38;
    const radius = Math.max(width, height) * 0.56;
    const grad = ctx.createRadialGradient(rx, ry, 0, rx, ry, radius);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  return canvas.toDataURL("image/png");
}

async function downloadImage() {
  const poster = document.querySelector(".poster");
  const elementsToHide = document.querySelectorAll(".no-export");
  const originalPosterStyle = {
    transform: poster.style.transform,
    position: poster.style.position,
    left: poster.style.left,
    top: poster.style.top,
    backgroundImage: poster.style.backgroundImage,
    backgroundSize: poster.style.backgroundSize
  };
  const originalDisplays = Array.from(elementsToHide, element => element.style.display);

  // Hide buttons
  elementsToHide.forEach(el => el.style.display = "none");

  // 🔥 STEP 1: Replace inputs with text
  const inputs = poster.querySelectorAll('input:not([type="hidden"])');
  const inputReplacements = [];

  inputs.forEach(input => {
    const span = document.createElement("span");

    span.innerText = (input.value || "").toUpperCase(); // FORCE UPPERCASE
    span.className = input.className;

    // copy font styles (important)
    const style = window.getComputedStyle(input);
    span.style.fontSize = style.fontSize;
    span.style.fontWeight = style.fontWeight;
    span.style.textAlign = style.textAlign;
    span.style.width = style.width;
    span.style.display = "inline-block";

    inputReplacements.push({
      parent: input.parentNode,
      input: input,
      span: span
    });

    input.parentNode.replaceChild(span, input);
  });

  // Capture the full-resolution poster, not its viewport-scaled preview.
  poster.style.transform = "none";
  poster.style.position = "absolute";
  poster.style.left = "0";
  poster.style.top = "0";

  // html2canvas drops CSS repeating-linear-gradient(130deg, ...); rasterize the
  // diagonal lines onto a PNG background layer for standings/ver/bg exports.
  const isStandingsTheme = document.body.classList.contains("pointable-theme");
  const isVerOrBgTheme = document.body.classList.contains("ver-theme") || document.body.classList.contains("bg-theme");
  if (isStandingsTheme || isVerOrBgTheme) {
    const posterWidth = poster.offsetWidth || (isStandingsTheme ? 1080 : 1920);
    const posterHeight = poster.offsetHeight || (isStandingsTheme ? 1350 : 1080);
    const diagUrl = createDiagonalBgDataUrl(posterWidth, posterHeight, {
      angleDeg: 130,
      spacing: isStandingsTheme ? 18 : 19,
      lineWidth: 2.2,
      lineColor: isStandingsTheme ? "rgba(19, 63, 101, 0.11)" : "rgba(24, 67, 103, 0.095)",
      radialHighlight: isStandingsTheme
    });
    const baseGrad = isStandingsTheme
      ? "linear-gradient(180deg, #fbfdfe, #e7f1f5 76%, #f9fcfd)"
      : "linear-gradient(180deg, #f8fbfc, #e8f2f5 72%, #f8fbfc)";
    poster.style.backgroundImage = `url("${diagUrl}"), ${baseGrad}`;
    poster.style.backgroundSize = "100% 100%";
  }

  try {
    const canvas = await html2canvas(poster, {
      scale: 2,
      width: poster.offsetWidth,
      height: poster.offsetHeight,
      windowWidth: Math.max(window.innerWidth, poster.offsetWidth),
      windowHeight: Math.max(window.innerHeight, poster.offsetHeight)
    });
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = "ff-standings.png";
    link.click();
  } finally {
    inputReplacements.forEach(item => {
      item.parent.replaceChild(item.input, item.span);
    });
    Object.assign(poster.style, originalPosterStyle);
    elementsToHide.forEach((element, index) => {
      element.style.display = originalDisplays[index];
    });
  }
}



/* ==============================
   RESET STANDINGS
============================== */
function clearBroadcastState() {
  [
    STORAGE_KEY,
    "ff_mvp_players",
    "ff_overlays_v1",
    "ff_live_session_v1",
    "ff_live_session_signal",
    "ff_overlay_title"
  ].forEach(key => localStorage.removeItem(key));
}

async function resetStandings() {
  const confirmReset = confirm("Are you sure you want to reset all standings?");
  if (!confirmReset) return;

  if (typeof window.__ffMarkExplicitNav === "function") {
    window.__ffMarkExplicitNav();
  }

  if (typeof window.sbDeleteOverlays !== "function") {
    console.error("Could not reset standings: the Supabase delete function is unavailable.");
    alert("Could not reset standings completely. Please reload the page and try again.");
    return;
  }

  let overlaysDeleted = false;
  try {
    overlaysDeleted = await window.sbDeleteOverlays();
  } catch (error) {
    console.error("Could not reset standings in Supabase.", error);
    alert("Could not reset standings in the cloud. Check your connection and try again.");
    return;
  }

  if (!overlaysDeleted) {
    console.error("Could not reset standings: Supabase did not confirm overlay deletion.");
    alert("Could not reset standings in the cloud. Check your connection and try again.");
    return;
  }

  clearBroadcastState();
  window.location.href = "index.html";
}
