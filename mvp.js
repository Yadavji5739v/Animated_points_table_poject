const MVP_KEY = "ff_mvp_players";

/* ==========================
   SCALE POSTER TO FIT SCREEN — always perfect 16:9, no stretching
========================== */
function scalePoster() {
  const poster = document.getElementById("animationPoster");
  if (!poster) return;
  const scale = Math.min(
    window.innerWidth  / 1920,
    window.innerHeight / 1080
  );
  poster.style.transform = `scale(${scale})`;
}
window.addEventListener("resize", scalePoster);
document.addEventListener("DOMContentLoaded", scalePoster);

/* ==========================
   FILE UPLOAD
========================== */
document.addEventListener("DOMContentLoaded", () => {
  const input  = document.getElementById("logFile");
  const status = document.getElementById("statusText");
  if (!input) return;

  input.addEventListener("change", function () {
    if (!this.files || this.files.length === 0) return;
    const file = this.files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      processMVP(e.target.result);
      if (status) status.textContent = "File uploaded successfully ✓";
      this.value = "";
    };
    reader.onerror = () => console.error("❌ File read failed");
    reader.readAsText(file);
  });
});

/* =====================================================
   PROCESS MVP DATA
===================================================== */
function processMVP(text) {
  const lines = text.split("\n");
  let players = window.normalizeMvpPlayerData(JSON.parse(localStorage.getItem(MVP_KEY) || "{}"));
  let currentTeamRank = 999;
  let currentTeamName = "UNKNOWN TEAM";

  lines.forEach(rawLine => {
    const line = rawLine.trim();

    if (line.startsWith("TeamName:")) {
      const teamMatch = line.match(/TeamName:\s(.+?)\s+Rank:/);
      const rankMatch = line.match(/Rank:\s+(\d+)/);
      if (teamMatch) currentTeamName = teamMatch[1].trim();
      if (rankMatch) currentTeamRank = parseInt(rankMatch[1], 10);
      return;
    }

    if (line.startsWith("NAME:")) {
      const nameMatch = line.match(/NAME:\s(.+?)\s+ID:/);
      const killMatch = line.match(/KILL:\s+(\d+)/);
      if (!nameMatch || !killMatch) return;

      const playerName = window.resolvePlayerNameAlias(currentTeamName, nameMatch[1].trim());
      const playerKey = window.getMvpPlayerDataKey(currentTeamName, playerName);
      const kills = parseInt(killMatch[1], 10);

      if (!players[playerKey]) {
        players[playerKey] = { name: playerName, team: currentTeamName, kills: 0, bestTeamRank: currentTeamRank };
      }
      players[playerKey].kills += kills;
      players[playerKey].team = currentTeamName;
      players[playerKey].bestTeamRank = Math.min(players[playerKey].bestTeamRank, currentTeamRank);
    }
  });

  localStorage.setItem(MVP_KEY, JSON.stringify(players));
  return players;
}

/* =====================================================
   LOAD MVP PAGE
===================================================== */
function loadMVP() {
  scalePoster();

  const container = document.getElementById("animatedMvpPlayers");
  if (!container) return;

  const data = JSON.parse(localStorage.getItem(MVP_KEY) || "{}");
  const players = Object.values(data || {})
    .filter(player => player && player.name)
    .sort((a, b) =>
      (Number(b.kills) || 0) - (Number(a.kills) || 0) ||
      (Number(a.bestTeamRank) || 999) - (Number(b.bestTeamRank) || 999)
    );

  const revealDelays = { 5: "0s", 4: "2s", 3: "4s", 2: "6s", 1: "11.5s" };
  const cards = [5, 4, 3, 2, 1].map(rank => {
    const player = players[rank - 1] || {
      name: `PLAYER ${rank}`,
      team: "TEAM",
      kills: 0
    };
    const card = document.createElement("article");
    card.className = `animated-player rank-${rank}`;
    card.style.setProperty("--reveal-delay", revealDelays[rank]);

    const portraitFrame = document.createElement("div");
    portraitFrame.className = "portrait-frame";

    const portrait = document.createElement("img");
    portrait.className = "player-portrait";
    portrait.alt = `${player.name} character portrait`;
    window.setPlayerPortrait(portrait, player.team, player.name);

    const rankMarker = document.createElement("span");
    rankMarker.className = "player-rank";
    rankMarker.textContent = `#${rank}`;
    portraitFrame.append(portrait, rankMarker);

    const info = document.createElement("div");
    info.className = "player-info";

    const name = document.createElement("h2");
    name.className = "player-name";
    name.textContent = player.name;

    const team = document.createElement("div");
    team.className = "player-team";
    team.textContent = player.team || "TEAM";

    const stats = document.createElement("div");
    stats.className = "player-stats";
    const kills = document.createElement("strong");
    kills.textContent = `${Number(player.kills) || 0} KILLS`;
    stats.append(kills);

    info.append(name, team, stats);
    card.append(portraitFrame, info);
    return card;
  });
  container.replaceChildren(...cards);
}

function addExportDiagonalLines(exportPoster) {
  const background = exportPoster.querySelector(".ver-background");
  if (!background) throw new Error("Could not find the MVP poster background.");

  const lineCanvas = document.createElement("canvas");
  lineCanvas.width = 1920;
  lineCanvas.height = 1080;
  Object.assign(lineCanvas.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none"
  });

  const context = lineCanvas.getContext("2d");
  if (!context) throw new Error("Could not draw the MVP poster background lines.");

  context.strokeStyle = "rgba(56, 206, 186, 0.18)";
  context.lineWidth = 2;
  for (let x = -1080; x <= 3000; x += 116) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x - 730, 1080);
    context.stroke();
  }

  const overlay = background.querySelector(".arena-overlay");
  background.insertBefore(lineCanvas, overlay || null);
}

async function downloadMVP() {
  const poster = document.getElementById("animationPoster");
  const button = document.getElementById("downloadMvpBtn");
  if (!poster || typeof window.html2canvas !== "function") {
    const error = new Error("The MVP poster or PNG renderer is unavailable.");
    console.error("Could not export the MVP poster.", error);
    alert("Could not prepare the MVP PNG. Please reload the page and try again.");
    return;
  }

  const originalBodyOverflow = document.body.style.overflow;
  const originalButtonVisibility = button ? button.style.visibility : "";
  let exportPoster;

  try {
    const sourcePortraits = Array.from(poster.querySelectorAll(".player-portrait"));
    await Promise.all(sourcePortraits.map(async portrait => {
      for (let attempt = 0; attempt < 100; attempt += 1) {
        if (portrait.complete && portrait.naturalWidth > 0) return;
        await new Promise(resolve => window.setTimeout(resolve, 100));
      }
      throw new Error(`Could not load the original dimensions for portrait "${portrait.alt}".`);
    }));

    exportPoster = poster.cloneNode(true);
    exportPoster.removeAttribute("id");
    exportPoster.classList.add("is-exporting");
    Object.assign(exportPoster.style, {
      transform: "none",
      position: "fixed",
      left: "0px",
      top: "0px",
      width: "1920px",
      height: "1080px",
      minWidth: "1920px",
      minHeight: "1080px",
      maxWidth: "none",
      maxHeight: "none",
      boxSizing: "border-box",
      zIndex: "9999",
      margin: "0"
    });
    addExportDiagonalLines(exportPoster);

    document.body.style.overflow = "hidden";
    if (button) button.style.visibility = "hidden";
    document.body.appendChild(exportPoster);

    const exportPortraits = Array.from(exportPoster.querySelectorAll(".player-portrait"));
    exportPortraits.forEach((portrait, index) => {
      const sourcePortrait = sourcePortraits[index];
      const frame = portrait.closest(".portrait-frame");
      const naturalWidth = sourcePortrait && sourcePortrait.naturalWidth;
      const naturalHeight = sourcePortrait && sourcePortrait.naturalHeight;
      if (!frame || !naturalWidth || !naturalHeight) {
        throw new Error(`Could not read the original dimensions for portrait "${portrait.alt}".`);
      }

      const availableWidth = Math.max(1, frame.clientWidth - 24);
      const availableHeight = Math.max(1, frame.clientHeight - 24);
      const scale = Math.min(availableWidth / naturalWidth, availableHeight / naturalHeight);
      const width = naturalWidth * scale;
      const height = naturalHeight * scale;

      Object.assign(portrait.style, {
        position: "absolute",
        left: `${(frame.clientWidth - width) / 2}px`,
        right: "auto",
        top: "auto",
        bottom: "0px",
        width: `${width}px`,
        height: `${height}px`,
        maxWidth: "none",
        maxHeight: "none",
        padding: "0px",
        objectFit: "fill",
        objectPosition: "center bottom"
      });
    });

    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const renderedCanvas = await window.html2canvas(exportPoster, {
      scale: 1,
      useCORS: true,
      backgroundColor: "#041516",
      width: 1920,
      height: 1080,
      windowWidth: 1920,
      windowHeight: 1080
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1920;
    canvas.height = 1080;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not create the MVP PNG canvas.");

    context.fillStyle = "#041516";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const imageScale = Math.min(
      canvas.width / renderedCanvas.width,
      canvas.height / renderedCanvas.height
    );
    const imageWidth = renderedCanvas.width * imageScale;
    const imageHeight = renderedCanvas.height * imageScale;
    context.drawImage(
      renderedCanvas,
      (canvas.width - imageWidth) / 2,
      (canvas.height - imageHeight) / 2,
      imageWidth,
      imageHeight
    );
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = "match-mvp.png";
    link.click();
  } catch (error) {
    console.error("Could not export the MVP poster.", error);
    alert("Could not download the MVP PNG. Please try again.");
  } finally {
    if (exportPoster) exportPoster.remove();
    document.body.style.overflow = originalBodyOverflow;
    if (button) button.style.visibility = originalButtonVisibility;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadMVP();
  const downloadButton = document.getElementById("downloadMvpBtn");
  if (downloadButton) downloadButton.addEventListener("click", downloadMVP);
});