/* ============================================================
   SHOW CONTROLLER — Cinematic Broadcast Sequence
   Extracted from show.html inline <script> for modularity
   Added: keyboard navigation, 6-match MVP logic, session params
   ============================================================ */

const FF_MVP_KEY = "ff_mvp_players";
const SHOW_STAGE_EXTRA_MS = 4000;
const TARGETED_PAGE_EXTENSION_MS = 3000;
/* FF_OVERLAYS_KEY and FF_STORAGE_KEY come from overlay-data.js */

// Stage tracking for keyboard navigation
let ffCurrentStageIndex = -1;
let ffStageQueue = [];
let ffMatchSixMilestone = false; // true if 6-matches completed (multiple of 6)
let ffChampionTeamName = "CHAMPION";
let ffMvpPlayers = [];
let ffShowPayload = null;
let ffAdvanceResolve = null;
let ffPointsTableShown = false;

// Tiny anime-less promise-based animation helpers
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
function fadeIn(el, dur = 500) {
  return new Promise(r => {
    el.style.transition = `opacity ${dur}ms ease`;
    el.style.opacity = 1;
    setTimeout(r, dur);
  });
}

function resolveWinnerTeamLogo(teamName) {
  const byName = window.TEAM_MEDIA_BY_NAME || {};
  const byRank = window.TEAM_MEDIA_BY_RANK || {};
  const normalizedName = String(teamName || "").trim().toUpperCase();
  const matchedByName =
    (typeof window.resolveTeamMediaByName === "function" && window.resolveTeamMediaByName(teamName)) ||
    byName[normalizedName] ||
    Object.entries(byName).find(([key]) => key.trim().toUpperCase() === normalizedName)?.[1];
  const file = (matchedByName && matchedByName.logo) || byRank[1]?.logo || "1.png";
  return `assets/logo/${file}`;
}

function getWinnerTeamWordmark(teamName) {
  const words = String(teamName || "").toUpperCase().match(/[A-Z0-9]+/g) || [];
  return words.find(word => word.length <= 3) ||
    words.map(word => word.charAt(0)).join("").slice(0, 4) ||
    "TEAM";
}

function fadeOut(el, dur = 500) {
  return new Promise(r => {
    el.style.transition = `opacity ${dur}ms ease`;
    el.style.opacity = 0;
    setTimeout(r, dur);
  });
}
function animEl(el, props, dur = 400) {
  return new Promise(r => {
    el.style.transition = `all ${dur}ms cubic-bezier(.2,0,.2,1)`;
    Object.assign(el.style, props);
    setTimeout(r, dur);
  });
}

/* ---- Data ---- */
function getMVPData() {
  try {
    if (ffShowPayload && Array.isArray(ffShowPayload.mvp) && ffShowPayload.mvp.length) {
      return ffShowPayload.mvp
        .filter(player => player && player.name)
        .sort((a, b) => (b.kills || 0) - (a.kills || 0) || (a.bestTeamRank || 999) - (b.bestTeamRank || 999));
    }

    // 1. Individual player data from ff_mvp_players
    const data = JSON.parse(localStorage.getItem(FF_MVP_KEY) || "{}");
    let players = Object.values(data).filter(p => p && p.name && p.name !== "—");
    if (players.length > 0) {
      players.sort((a, b) =>
        (b.kills || 0) !== (a.kills || 0) ? (b.kills || 0) - (a.kills || 0) : (a.bestTeamRank || 999) - (b.bestTeamRank || 999)
      );
      return players;
    }

    // 2. Fallback to team standings data if individual player entries are not in log
    const teamsData = JSON.parse(localStorage.getItem(FF_STORAGE_KEY) || "{}");
    const teams = Object.values(teamsData);
    if (teams.length > 0) {
      teams.sort((a, b) => (b.total || 0) - (a.total || 0) || (b.kills || 0) - (a.kills || 0));
      return teams.slice(0, 5).map((t, idx) => ({
        name: `PLAYER ${idx + 1}`,
        team: t.name || `TEAM ${idx + 1}`,
        kills: t.kills || 0,
        bestTeamRank: idx + 1
      }));
    }

    // 3. Fallback to latest stored overlay
    const store = JSON.parse(localStorage.getItem(FF_OVERLAYS_KEY) || "{}");
    const keys = Object.keys(store);
    if (keys.length > 0) {
      const latest = store[keys[keys.length - 1]];
      if (latest && latest.teams && latest.teams.length) {
        return latest.teams.slice(0, 5).map((t, idx) => ({
          name: `PLAYER ${idx + 1}`,
          team: t.n || `TEAM ${idx + 1}`,
          kills: t.k || 0,
          bestTeamRank: idx + 1
        }));
      }
    }
  } catch (e) { }

  // 4. Default fallback so 5 MVP cards are ALWAYS visible on screen
  return [
    { name: "PLAYER 1", team: "CHAMPION TEAM", kills: 12, bestTeamRank: 1 },
    { name: "PLAYER 2", team: "RUNNER UP", kills: 9, bestTeamRank: 2 },
    { name: "PLAYER 3", team: "THIRD PLACE", kills: 7, bestTeamRank: 3 },
    { name: "PLAYER 4", team: "FOURTH PLACE", kills: 5, bestTeamRank: 4 },
    { name: "PLAYER 5", team: "FIFTH PLACE", kills: 4, bestTeamRank: 5 }
  ];
}

function getChampionTeam() {
  try {
    const payloadTeams = Array.isArray(ffShowPayload && ffShowPayload.teams)
      ? ffShowPayload.teams
      : [];
    const teamsData = JSON.parse(localStorage.getItem(FF_STORAGE_KEY) || "{}");
    const teams = payloadTeams.length ? payloadTeams.slice() : Object.values(teamsData);
    if (teams.length) {
      teams.sort((a, b) => {
        const totalA = Number(a.total ?? a.t) || 0;
        const totalB = Number(b.total ?? b.t) || 0;
        if (totalB !== totalA) return totalB - totalA;

        const booyahA = Number(a.booyah ?? a.b) || 0;
        const booyahB = Number(b.booyah ?? b.b) || 0;
        if (booyahB !== booyahA) return booyahB - booyahA;

        const killsA = Number(a.kills ?? a.k) || 0;
        const killsB = Number(b.kills ?? b.k) || 0;
        if (killsB !== killsA) return killsB - killsA;
        return 0;
      });
      const top = teams[0];
      const name = top && (top.name || top.n);
      if (name) {
        return {
          n: name,
          players: Array.isArray(top.players) ? top.players : [],
          k: Number(top.kills ?? top.k) || 0,
          p: Number(top.pos ?? top.p) || 0,
          t: Number(top.total ?? top.t) || 0
        };
      }
    }

    const store = JSON.parse(localStorage.getItem(FF_OVERLAYS_KEY) || "{}");
    const keys = Object.keys(store);
    if (!keys.length) return null;
    const latest = store[keys[keys.length - 1]];
    const fallback = latest && latest.teams && latest.teams[0];
    if (!fallback) return null;
    return {
      n: fallback.n || fallback.name || "CHAMPION",
      players: Array.isArray(fallback.players) ? fallback.players : [],
      k: Number(fallback.k ?? fallback.kills) || 0,
      p: Number(fallback.p ?? fallback.pos) || 0,
      t: Number(fallback.t ?? fallback.total) || 0
    };
  } catch (e) { return null; }
}

function getPointsTableUrl() {
  const params = new URLSearchParams(window.location.search);
  const iframeParams = new URLSearchParams({ embed: "1" });
  const session = params.get("session");
  const d = params.get("d");
  const sbid = params.get("sbid");
  
  if (sbid) {
    iframeParams.set("sbid", sbid);
    if (session) iframeParams.set("session", session);
  } else if (session) {
    iframeParams.set("session", session);
  } else if (d) {
    iframeParams.set("d", d);
  }
  return `live.html?v=5&${iframeParams.toString()}`;
}

function applyShowThemeToPointsFrame(frame) {
  const applyTheme = () => {
    const frameDocument = frame.contentDocument;
    if (!frameDocument || !frameDocument.head) {
      console.warn("[Show] Points table theme could not be applied: frame document is unavailable.");
      return;
    }
    const fitTeamNames = () => {
      const fitNames = frame.contentWindow && frame.contentWindow.fitTeamNameText;
      if (typeof fitNames === "function") fitNames(frameDocument);
    };

    const nonstopLogo = frameDocument.querySelector(".sponsor-right .sponsor-logo");
    if (nonstopLogo) {
      nonstopLogo.src = new URL("assets/nonstop.png", frameDocument.URL).href;
      nonstopLogo.alt = "Nonstop Gaming";
    }
    if (frameDocument.getElementById("show-live-theme")) {
      fitTeamNames();
      return;
    }

    const themeLink = frameDocument.createElement("link");
    themeLink.id = "show-live-theme";
    themeLink.rel = "stylesheet";
    themeLink.href = new URL("show-live-theme.css?v=44", window.location.href).href;
    themeLink.addEventListener("load", fitTeamNames, { once: true });

    const titleMain = frameDocument.getElementById("titleMain");
    const titlePhase = frameDocument.getElementById("titlePhase");
    if (titleMain) titleMain.textContent = "ESPORTS";
    if (titlePhase) titlePhase.textContent = "STANDINGS";
    frameDocument.head.appendChild(themeLink);
  };

  frame.addEventListener("load", applyTheme);
  applyTheme();
}

function setupShowFooterCountryLogos() {
  document.querySelectorAll(".show-footer-country").forEach(country => {
    const candidates = (country.dataset.logoFiles || "").split(",").filter(Boolean);
    const image = country.querySelector("img");
    let candidateIndex = 0;

    const tryNextLogo = () => {
      if (!image) return;
      if (candidateIndex >= candidates.length) {
        image.remove();
        return;
      }
      image.src = `assets/country/${candidates[candidateIndex++]}`;
    };

    if (image) {
      image.addEventListener("error", tryNextLogo);
      tryNextLogo();
    }
  });
}

function refreshPointsTableFrame() {
  const frame = document.getElementById("pointsTableFrame");
  if (!frame) return;
  const nextSrc = getPointsTableUrl();
  frame.src = `${nextSrc}&refresh=${Date.now()}`;
}

function setupShowLiveRefresh() {
  const session = new URLSearchParams(window.location.search).get("session");
  const sbid = new URLSearchParams(window.location.search).get("sbid");
  const targetId = session || sbid;
  if (!targetId) return;

  let lastSignal = localStorage.getItem(FF_LIVE_SESSION_SIGNAL_KEY) || "";
  const refresh = () => {
    const signal = localStorage.getItem(FF_LIVE_SESSION_SIGNAL_KEY) || "";
    if (signal === lastSignal) return;
    lastSignal = signal;
    refreshPointsTableFrame();
  };

  window.addEventListener("storage", event => {
    if (event.key === FF_LIVE_SESSION_SIGNAL_KEY || event.key === FF_OVERLAYS_KEY) {
      refresh();
    }
  });
  setInterval(refresh, 1000);

  // Supabase realtime refresh
  if (typeof sbSubscribeToSession === "function") {
    sbSubscribeToSession(targetId, (data) => {
      console.log("[Show] Realtime update from Supabase");
      ffShowPayload = data;
      const champion = getChampionTeam();
      if (champion) ffChampionTeamName = champion.n;
      ffMvpPlayers = getMVPData();
      refreshPointsTableFrame();
    });
  }
}

/** Seed localStorage from URL params so OBS (isolated profile) can read overlay data. */
async function seedOverlayFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const d = params.get("d");
    const session = params.get("session");
    const sbid = params.get("sbid");

    let payload = null;

    // 1. Try loading latest session data from Supabase
    if (session && typeof sbLoadOverlayBySession === "function") {
      try {
        payload = await sbLoadOverlayBySession(session);
        if (payload) {
          console.log("[Show] Loaded from Supabase session:", session);
        }
      } catch (e) {}
    }

    // 2. Try loading by sbid from Supabase
    if (!payload && sbid && typeof sbLoadOverlay === "function") {
      try {
        payload = await sbLoadOverlay(sbid);
        if (payload) {
          console.log("[Show] Loaded from Supabase sbid:", sbid);
        }
      } catch (e) {}
    }

    // 3. Fallback: Load latest active session from Supabase
    if (!payload && typeof sbLoadLatestOverlay === "function") {
      try {
        payload = await sbLoadLatestOverlay();
        if (payload) {
          console.log("[Show] Loaded latest active session from Supabase:", payload.session_id);
        }
      } catch (e) {}
    }

    // 4. Try loading from localStorage by session
    if (!payload && session) {
      try {
        const store = JSON.parse(localStorage.getItem(FF_OVERLAYS_KEY) || "{}");
        if (store[session]) {
          payload = store[session];
        }
      } catch(e) {}
    }

    // 5. Legacy d= param
    if (!payload && d) {
      payload = typeof ffDecodePayload === "function"
        ? ffDecodePayload(d)
        : JSON.parse(decodeURIComponent(atob(d)));
    }

    if (!payload) return null;

    ffShowPayload = payload;

    const store = JSON.parse(localStorage.getItem(FF_OVERLAYS_KEY) || "{}");
    const id = session || payload.id || "obs";
    store[id] = payload;
    localStorage.setItem(FF_OVERLAYS_KEY, JSON.stringify(store));

    // Mirror teams into ff_teams_data
    if (payload.teams && payload.teams.length) {
      const teamsData = {};
      payload.teams.forEach(team => {
        const name = team.n || "UNKNOWN TEAM";
        teamsData[name] = {
          name,
          booyah: team.b || 0,
          games: team.g || 0,
          kills: team.k || 0,
          pos: team.p || 0,
          total: team.t || 0,
          players: Array.isArray(team.players) ? team.players : []
        };
      });
      localStorage.setItem(FF_STORAGE_KEY, JSON.stringify(teamsData));
    }

    // Mirror MVP players into ff_mvp_players
    if (payload.mvp && Array.isArray(payload.mvp) && payload.mvp.length) {
      const mvpData = {};
      payload.mvp.forEach(player => {
        if (player.name) {
          mvpData[player.name] = {
            name: player.name,
            team: player.team || "",
            kills: player.kills || 0,
            bestTeamRank: player.bestTeamRank || 999
          };
        }
      });
      localStorage.setItem(FF_MVP_KEY, JSON.stringify(mvpData));
    }

    if (session) {
      localStorage.setItem("ff_live_session_v1", JSON.stringify({
        id: session,
        createdAt: Date.now(),
        expiresAt: Date.now() + 24 * 60 * 60 * 1000
      }));
    }

    if (payload.title) {
      const parts = payload.title.split(" ");
      localStorage.setItem("ff_overlay_title", JSON.stringify({
        main: parts[0] || payload.title,
        sub: parts.slice(1).join(" ") || ""
      }));
    }

    return payload;
  } catch (e) {
    console.error("Failed to seed overlay from URL:", e);
    return null;
  }
}

/** Check if total matches processed is a multiple of 6 (6, 12, 18...) */
function isMultipleOfSixMatches() {
  try {
    if (ffShowPayload && Array.isArray(ffShowPayload.teams) && ffShowPayload.teams.length) {
      const maxG = Math.max(...ffShowPayload.teams.map(t => t.g || 0));
      if (maxG >= 6 && maxG % 6 === 0) return true;
    }

    const teamsData = JSON.parse(localStorage.getItem(FF_STORAGE_KEY) || "{}");
    const teams = Object.values(teamsData);
    if (teams.length) {
      const maxGames = Math.max(...teams.map(t => t.games || 0));
      if (maxGames >= 6 && maxGames % 6 === 0) return true;
    }

    return false;
  } catch (e) {
    return false;
  }
}

/** Load overlay data from session/query param (like live.html does) */
async function loadShowFromSession() {
  try {
    const queryParams = new URLSearchParams(window.location.search);
    const session = queryParams.get("session");
    const sbid = queryParams.get("sbid");

    if (session && typeof sbLoadOverlayBySession === "function") {
      try {
        const sbData = await sbLoadOverlayBySession(session);
        if (sbData) {
          ffShowPayload = sbData;
          if (sbData.teams && sbData.teams.length) {
            ffChampionTeamName = sbData.teams[0].n || "CHAMPION";
          }
          return sbData;
        }
      } catch (e) {}
    }

    if (sbid && typeof sbLoadOverlay === "function") {
      try {
        const sbData = await sbLoadOverlay(sbid);
        if (sbData) {
          ffShowPayload = sbData;
          if (sbData.teams && sbData.teams.length) {
            ffChampionTeamName = sbData.teams[0].n || "CHAMPION";
          }
          return sbData;
        }
      } catch (e) {}
    }

    if (session) {
      const store = JSON.parse(localStorage.getItem(FF_OVERLAYS_KEY) || "{}");
      if (store[session]) {
        const data = store[session];
        ffShowPayload = data;
        if (data.teams && data.teams.length) {
          ffChampionTeamName = data.teams[0].n || "CHAMPION";
        }
        return data;
      }
    }
  } catch (e) { }
  return null;
}

/* ---- HUD Corners ---- */
function showHUD() {
  ["hc1", "hc2", "hc3", "hc4"].forEach(id => {
    document.getElementById(id).style.opacity = 1;
  });
}
function hideHUD() {
  ["hc1", "hc2", "hc3", "hc4"].forEach(id => {
    document.getElementById(id).style.opacity = 0;
  });
}

/* ---- 20-second code-rendered intro ---- */
async function runDropIntro() {
  const wrap = document.getElementById("codeIntro");
  const scene1 = document.getElementById("codeScene1");
  const scene2 = document.getElementById("codeScene2");
  if (!wrap || !scene1 || !scene2) return;

  hideHUD();
  wrap.style.display = "block";
  wrap.classList.add("code-active");
  scene1.classList.add("code-active");
  scene2.classList.remove("code-active");
  startCodeEmbers();
  setupCodeCountryLogos();
  await fadeIn(wrap, 600);
  await wait(10000);
  scene1.classList.remove("code-active");
  scene2.classList.add("code-active");
  await wait(18000);
  await fadeOut(wrap, 600);
  stopCodeEmbers();
  wrap.style.display = "none";
  wrap.classList.remove("code-active");
  scene1.classList.remove("code-active");
  scene2.classList.remove("code-active");
  showHUD();
}

function setupCodeCountryLogos() {
  document.querySelectorAll("#codeIntro .code-nation-card").forEach(card => {
    const candidates = (card.dataset.logoFiles || "").split(",").filter(Boolean);
    const image = card.querySelector("img");
    let candidateIndex = 0;

    const tryNextLogo = () => {
      if (!image) return;
      if (candidateIndex >= candidates.length) {
        image.remove();
        return;
      }
      image.src = `assets/country/${candidates[candidateIndex++]}`;
    };

    if (image) {
      image.addEventListener("error", tryNextLogo);
      tryNextLogo();
    }
  });
}

let codeEmberFrame = 0;
let codeEmbers = [];

function startCodeEmbers() {
  const canvas = document.getElementById("codeEmbers");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener("resize", resize);
  codeEmbers = Array.from({ length: 110 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 2.5 + 0.8,
    vx: (Math.random() - 0.5) * 0.6,
    vy: -(Math.random() * 1.4 + 0.4),
    alpha: Math.random() * 0.7 + 0.3,
    pulse: Math.random() * Math.PI * 2
  }));

  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    codeEmbers.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.85 + Math.sin(p.pulse) * 0.15), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(245, 183, 39, ${p.alpha * (0.72 + Math.sin(p.pulse) * 0.28)})`;
      ctx.shadowBlur = 12;
      ctx.shadowColor = "#f5b727";
      ctx.fill();
      p.x += p.vx;
      p.y += p.vy;
      p.pulse += 0.025;
      if (p.y < -10) {
        p.y = canvas.height + 10;
        p.x = Math.random() * canvas.width;
      }
    });
    codeEmberFrame = requestAnimationFrame(draw);
  };
  draw();
}

function stopCodeEmbers() {
  cancelAnimationFrame(codeEmberFrame);
  codeEmberFrame = 0;
  codeEmbers = [];
}

/* ---- MVP Reveal ---- */
function buildMVPCards(players) {
  const container = document.getElementById("mvpCardsContainer");
  if (!container) return;
  container.innerHTML = "";

  const rankLabels = ["#1", "#2", "#3", "#4", "#5"];
  const rankClasses = ["rank-1", "rank-2", "rank-3", "rank-4", "rank-5"];

  let list = Array.isArray(players) && players.length ? players : getMVPData();
  if (!list || !list.length) {
    list = getMVPData();
  }

  // Sort strictly by highest number of kills of individual player (descending)
  list.sort((a, b) => (b.kills || 0) - (a.kills || 0) || (a.bestTeamRank || 999) - (b.bestTeamRank || 999));

  const data = list.slice(0, 5);

  data.forEach((p, i) => {
    const wrap = document.createElement("div");
    wrap.className = `mvp-card-wrap ${rankClasses[i] || "rank-5"}`;
    wrap.id = `showMvpCard${i}`;
    wrap.innerHTML = `
      <div class="rank-badge">${rankLabels[i]}</div>
      <div class="player-img-wrap">
        <img class="player-img" alt="Player portrait">
      </div>
      <div class="mvp-card">
        <div class="card-info">
          <div class="kills-line">KILLS: <span class="kills-val">${p.kills || 0}</span></div>
          <div class="ign-line">IGN: <span class="ign-val">${(p.name || "—").toUpperCase()}</span></div>
          <div class="team-line">TEAM NAME: <span class="team-val">${(p.team || "—").toUpperCase()}</span></div>
        </div>
      </div>`;
    const portrait = wrap.querySelector(".player-img");
    portrait.alt = `${p.name || "Player"} portrait`;
    window.setPlayerPortrait(portrait, p.team, p.name);
    container.appendChild(wrap);
  });
}

function runMVPReveal(players) {
  return new Promise(async resolve => {
    buildMVPCards(players);

    const wrap = document.getElementById("mvpReveal");
    const title = document.getElementById("mvpRevealTitle");
    const btn = document.getElementById("mvpNextBtn");

    if (!wrap || !title) {
      resolve();
      return;
    }

    let completed = false;
    const finish = () => {
      if (completed) return;
      completed = true;
      wrap.style.pointerEvents = "none";
      fadeOut(wrap, 500).then(resolve);
    };

    wrap.style.opacity = 1;
    wrap.style.pointerEvents = "all";

    title.style.transition = "opacity 0.8s, transform 0.8s";
    title.style.opacity = 1; title.style.transform = "translateY(0)";
    await wait(1000);

    const cards = document.querySelectorAll(".mvp-card-wrap");
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      c.style.transition = "opacity 0.8s, transform 0.8s";
      c.style.opacity = 1; c.style.transform = "translateY(0) scale(1)";
      await wait(600);
    }

    if (btn) {
      btn.onclick = finish;
    }

    wrap.onclick = finish;
    setTimeout(finish, 7000 + SHOW_STAGE_EXTRA_MS);
  });
}

async function runMVPAnimation(players) {
  const overlay = document.getElementById("mvpAnimationOverlay");
  const frame = document.getElementById("mvpAnimationFrame");
  if (!overlay || !frame) {
    console.error("Could not show the MVP animation: its overlay is missing.");
    return;
  }

  const rankedPlayers = (Array.isArray(players) ? players : [])
    .filter(player => player && player.name)
    .sort((a, b) =>
      (Number(b.kills) || 0) - (Number(a.kills) || 0) ||
      (Number(a.bestTeamRank) || 999) - (Number(b.bestTeamRank) || 999)
    )
    .slice(0, 5);
  const animationUrl = new URL("mvp_animation.html", window.location.href);
  animationUrl.searchParams.set("v", "4");
  animationUrl.searchParams.set("players", JSON.stringify(rankedPlayers));

  const frameLoaded = new Promise((resolve, reject) => {
    frame.onload = resolve;
    frame.onerror = () => reject(new Error("The MVP animation page failed to load."));
  });
  frame.src = animationUrl.href;

  try {
    await frameLoaded;
  } catch (error) {
    console.error("Could not load the MVP animation.", error);
    frame.src = "about:blank";
    return;
  }

  overlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("mvp-animation-show-footer");
  overlay.classList.add("is-visible");
  try {
    await wait(17_000);
  } finally {
    overlay.classList.remove("is-visible");
    overlay.setAttribute("aria-hidden", "true");
    document.body.classList.remove("mvp-animation-show-footer");
    await wait(350);
    frame.src = "about:blank";
  }
}

/* ---- Winner Reveal ---- */
let ffStopWinnerCanvas = null;
let ffWinnerAutoTimer = null;

function spawnWinnerParticles() {
  const container = document.getElementById("winnerParticles");
  if (!container) return;
  container.innerHTML = "";
  for (let i = 0; i < 45; i++) {
    const p = document.createElement("div");
    p.className = "w-particle";
    p.style.left = (Math.random() * 100) + "%";
    p.style.top = (25 + Math.random() * 72) + "%";
    const size = 3 + Math.random() * 6;
    p.style.width = size + "px";
    p.style.height = size + "px";
    p.style.animationDelay = (Math.random() * 2.5) + "s";
    p.style.animationDuration = (2.2 + Math.random() * 2.2) + "s";
    container.appendChild(p);
  }
}

function runWinnerLightningAndSparks(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  let active = true;
  let rafId = 0;
  const startTime = performance.now();
  const sparks = [];

  function addSpark(x, y, color) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 4.5;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.8,
      life: 1,
      decay: 0.018 + Math.random() * 0.02,
      size: 1.5 + Math.random() * 2.5,
      color
    });
  }

  function drawBolt(x1, y1, x2, y2, displace, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const segments = 9;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const nx = x1 + (x2 - x1) * t + (Math.random() - 0.5) * displace;
      const ny = y1 + (y2 - y1) * t + (Math.random() - 0.5) * displace * 0.55;
      ctx.lineTo(nx, ny);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function tick(now) {
    if (!active && !sparks.length) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const elapsed = now - startTime;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Golden lightning surge around #winnerPrizeBox (matches 00:05 in video.mp4)
    if (active && elapsed >= 3150 && elapsed <= 4900) {
      const box = document.getElementById("winnerPrizeBox");
      if (box) {
        const rect = box.getBoundingClientRect();
        if (rect.width > 0 && Math.random() < 0.65) {
          const yMid = rect.top + rect.height * (0.2 + Math.random() * 0.6);
          drawBolt(rect.left - 30, yMid, rect.right + 30, yMid + (Math.random() - 0.5) * 26, 26, "#ffd447");
          if (Math.random() < 0.5) {
            drawBolt(rect.left + 10, rect.top, rect.right - 10, rect.bottom, 18, "#fff7cc");
          }
          for (let s = 0; s < 4; s++) {
            addSpark(
              rect.left + Math.random() * rect.width,
              rect.top + Math.random() * rect.height,
              Math.random() < 0.7 ? "#ffd447" : "#ffffff"
            );
          }
        }
      }
    }

    // Subtle ambient blue & gold sparks throughout the winner reveal
    if (active && elapsed > 1200 && Math.random() < 0.35) {
      addSpark(
        Math.random() * canvas.width,
        canvas.height * (0.25 + Math.random() * 0.65),
        Math.random() < 0.25 ? "#ed8500" : "#1355a0"
      );
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= sp.decay;
      if (sp.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = sp.life;
      ctx.fillStyle = sp.color;
      ctx.shadowColor = sp.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);
  return () => {
    active = false;
    if (rafId) cancelAnimationFrame(rafId);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}

function buildWinnerLineup(playerNames, teamName) {
  const container = document.getElementById("winnerLineup");
  if (!container) return;

  const roster = Array.isArray(playerNames)
    ? playerNames.filter(name => typeof name === "string" && name.trim()).slice(0, 5)
    : [];
  const imageFiles = window.getTeamPlayerImages(teamName);
  const lineup = [];
  const usedFiles = new Set();

  roster.forEach(playerName => {
    const fileName = window.findClosestTeamPlayerImage(teamName, playerName);
    const image = imageFiles.find(entry => entry.fileName === fileName);
    if (!image || usedFiles.has(fileName)) return;
    lineup.push({ playerName: image.playerName, fileName });
    usedFiles.add(fileName);
  });

  imageFiles.forEach(image => {
    if (lineup.length >= 5 || usedFiles.has(image.fileName)) return;
    lineup.push(image);
    usedFiles.add(image.fileName);
  });

  roster.forEach(playerName => {
    if (lineup.length >= 5) return;
    lineup.push({ playerName, fileName: null });
  });

  while (lineup.length < 5) {
    lineup.push({ playerName: `PLAYER ${lineup.length + 1}`, fileName: null });
  }

  if (imageFiles.length < 5) {
    console.warn(`[Show] Found ${imageFiles.length} player image(s) for "${teamName}". Add up to five portraits to assets/player-images/${teamName}.`);
  }

  container.replaceChildren();
  lineup.forEach(({ playerName, fileName }, index) => {
    const card = document.createElement("div");
    card.className = "champion-player";

    const art = document.createElement("div");
    art.className = "champion-player-art";

    const image = document.createElement("img");
    image.alt = playerName || `Player ${index + 1}`;
    if (fileName) {
      window.setPlayerImageFile(image, teamName, fileName);
    } else {
      window.setPlayerPortrait(image, teamName, playerName);
    }

    const tag = document.createElement("div");
    tag.className = "champion-player-tag";
    tag.textContent = playerName;

    art.append(image);
    card.append(art, tag);
    container.appendChild(card);
  });
}

function runWinnerReveal(teamName) {
  return new Promise(async resolve => {
    const wrap = document.getElementById("winnerReveal");
    const label = document.getElementById("winnerLabel");
    const team = document.getElementById("winnerTeamName");
    const teamLogo = document.getElementById("winnerTeamLogo");
    const teamIdentity = teamLogo && teamLogo.closest(".winner-team-identity");
    const teamWordmark = document.getElementById("winnerTeamWordmark");
    const elims = document.getElementById("winnerElims");
    const pPoints = document.getElementById("winnerPPoints");
    const total = document.getElementById("winnerTotal");

    if (!wrap || !team) {
      resolve();
      return;
    }

    if (typeof ffStopWinnerCanvas === "function") {
      ffStopWinnerCanvas();
      ffStopWinnerCanvas = null;
    }

    const champion = getChampionTeam();
    const winnerName = champion && champion.n || teamName || ffChampionTeamName || "CHAMPION";
    buildWinnerLineup(champion && champion.players || [], winnerName);
    if (label) label.textContent = "TABLE TOPPERS";
    team.textContent = winnerName;
    if (elims) elims.textContent = champion && champion.k || 0;
    if (pPoints) pPoints.textContent = champion && champion.p || 0;
    if (total) total.textContent = champion && champion.t || 0;
    if (teamLogo) {
      if (teamIdentity && teamWordmark) {
        teamIdentity.classList.remove("has-wordmark");
        teamWordmark.textContent = getWinnerTeamWordmark(winnerName);
        teamLogo.onerror = () => teamIdentity.classList.add("has-wordmark");
      }
      teamLogo.src = resolveWinnerTeamLogo(winnerName);
      teamLogo.alt = `${winnerName} team logo`;
    }

    // Restart CSS keyframe sequence cleanly on replay
    wrap.classList.remove("winner-reveal-active");
    void wrap.offsetWidth;

    hideHUD();

    wrap.classList.add("winner-reveal-active");
    wrap.style.opacity = 1;
    wrap.style.pointerEvents = "none";

    spawnWinnerParticles();
    const fireCanvas = document.getElementById("winnerCanvas");
    ffStopWinnerCanvas = runWinnerLightningAndSparks(fireCanvas);

    await wait(900);
    wrap.style.pointerEvents = "all";

    let done = false;
    const finish = async () => {
      if (done) return;
      done = true;
      clearTimeout(ffWinnerAutoTimer);
      ffWinnerAutoTimer = null;
      wrap.style.pointerEvents = "none";
      if (typeof ffStopWinnerCanvas === "function") {
        ffStopWinnerCanvas();
        ffStopWinnerCanvas = null;
      }
      await fadeOut(wrap, 450);
      wrap.classList.remove("winner-reveal-active");
      showHUD();
      await runPointsTable(() => fadeOut(wrap, 500));
      resolve();
    };

    clearTimeout(ffWinnerAutoTimer);
    ffWinnerAutoTimer = setTimeout(finish, 8500 + SHOW_STAGE_EXTRA_MS + TARGETED_PAGE_EXTENSION_MS);
    wrap.onclick = finish;
  });
}

/* ---- Celebration ---- */
function runFireworks(canvas) {
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  const colors = ["#20ddff", "#ffd447", "#fff", "#1676ff", "#ff6a00", "#ff3f7f"];
  let particles = [];

  function burst(x, y) {
    for (let i = 0; i < 80; i++) {
      const angle = (Math.PI * 2 / 60) * i;
      const speed = 2 + Math.random() * 5;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 1, decay: 0.015 + Math.random() * 0.01,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 1 + Math.random() * 3
      });
    }
  }

  let bursting = true;
  const burstInterval = setInterval(() => {
    if (!bursting) { clearInterval(burstInterval); return; }
    burst(Math.random() * canvas.width, Math.random() * canvas.height * 0.7);
  }, 600);

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      p.vy += 0.08; p.life -= p.decay;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color; ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    if (bursting || particles.length) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  tick();
  return () => { bursting = false; };
}

function runCelebration(teamName, mvpPlayer) {
  return new Promise(async resolve => {
    const wrap = document.getElementById("celebration");
    const teamEl = document.getElementById("celebTeamName");
    const mvpEl = document.getElementById("celebMvpBadge");
    const canvas = document.getElementById("celebCanvas");
    const btn = document.getElementById("celebNextBtn");

    if (!wrap || !teamEl || !mvpEl || !canvas) {
      resolve();
      return;
    }

    let completed = false;
    const finish = async () => {
      if (completed) return;
      completed = true;
      const stopFire = runFireworks(canvas);
      stopFire();
      wrap.style.pointerEvents = "none";
      await fadeOut(wrap, 500);
      resolve();
      runPointsTable();
    };

    teamEl.textContent = (teamName || "CHAMPION").toUpperCase();
    if (mvpPlayer) mvpEl.textContent = `⭐ MVP: ${mvpPlayer.name || "—"} (${mvpPlayer.kills || 0} KILLS)`;

    wrap.style.opacity = 1;
    wrap.style.pointerEvents = "none";

    const stopFire = runFireworks(canvas);
    await wait(1000);
    wrap.style.pointerEvents = "all";

    if (btn) btn.onclick = finish;
    wrap.onclick = finish;
    setTimeout(finish, 4000 + SHOW_STAGE_EXTRA_MS);
  });
}

/* ---- Transition Wipe ---- */
async function runTransitionWipe() {
  const wrap = document.getElementById("transWipe");
  const beam = document.getElementById("wipeBeam");
  wrap.style.opacity = 1;
  beam.style.transition = "transform 0.8s linear";
  beam.style.transform = "rotate(15deg) translateX(200%)";
  await wait(900);
  wrap.style.opacity = 0;
  beam.style.transform = "rotate(15deg) translateX(-120%)";
}

/* ---- Points Table ---- */
async function runPointsTable(onTableShown) {
  if (ffPointsTableShown) {
    if (onTableShown) await onTableShown();
    return;
  }
  ffPointsTableShown = true;

  const wrap = document.getElementById("pointsTableWrap");
  const header = document.getElementById("ptHeader");
  const footer = document.getElementById("ptFooter");

  if (!wrap) return;
  const showFooter = document.getElementById("showFooter");
  if (showFooter) {
    showFooter.classList.add("points-table-playing");
    let teamCount = Array.isArray(ffShowPayload && ffShowPayload.teams)
      ? ffShowPayload.teams.length
      : 0;
    if (!teamCount) {
      try {
        teamCount = Object.keys(JSON.parse(localStorage.getItem(FF_STORAGE_KEY) || "{}")).length;
      } catch (error) {
        console.warn("[Show] Could not read the team count for footer visibility.", error);
        teamCount = 0;
      }
    }
    showFooter.classList.toggle("hide-for-24-teams", teamCount > 18);
  }

  // iframe src is set on page load (see DOMContentLoaded) with ?d= payload for OBS

  wrap.style.opacity = 0;
  wrap.style.pointerEvents = "all";
  wrap.style.display = "flex";

  await runTransitionWipe();

  const frame = document.getElementById("pointsTableFrame");
  if (frame && frame.contentWindow && typeof frame.contentWindow.ffReplay === "function") {
    frame.contentWindow.ffReplay();
  } else {
    console.warn("[Show] Points table entrance could not be replayed: iframe is not ready.");
  }

  await fadeIn(wrap, 800);
  await wait(1500); // Give iframe time to load and render
  if (header) header.style.opacity = 1;
  await wait(300);
  if (footer) footer.style.opacity = 1;
  if (onTableShown) await onTableShown();
  
  // Display points table for 60 seconds then stay on screen
  await wait(45000 + SHOW_STAGE_EXTRA_MS);
}

/* ============================================================
   KEYBOARD & REMOTE NAVIGATION CONTROLS
   ============================================================ */

function handleNextStage() {
  const pointsWrap = document.getElementById("pointsTableWrap");
  const celebration = document.getElementById("celebration");
  const winner = document.getElementById("winnerReveal");
  const mvp = document.getElementById("mvpReveal");
  const celebNext = document.getElementById("celebNextBtn");
  const tableBtn = document.getElementById("wTableBtn");
  const mvpBtn = document.getElementById("mvpNextBtn");

  if (celebNext && parseFloat(getComputedStyle(celebration).opacity || "0") > 0) {
    celebNext.click();
  } else if (winner && parseFloat(getComputedStyle(winner).opacity || "0") > 0) {
    if (tableBtn) tableBtn.click();
    else winner.click();
  } else if (mvpBtn && parseFloat(getComputedStyle(mvp).opacity || "0") > 0) {
    mvpBtn.click();
  }
}

function handlePrevStage() {
  const pointsWrap = document.getElementById("pointsTableWrap");
  const celebration = document.getElementById("celebration");
  const winner = document.getElementById("winnerReveal");
  const mvp = document.getElementById("mvpReveal");

  if (pointsWrap && parseFloat(getComputedStyle(pointsWrap).opacity || "0") > 0) {
    fadeOut(pointsWrap, 400).then(() => {
      const footer = document.getElementById("showFooter");
      if (footer) {
        footer.classList.remove("points-table-playing");
        footer.classList.remove("hide-for-24-teams");
      }
      return runWinnerReveal(ffChampionTeamName);
    });
    return;
  }

  if (celebration && parseFloat(getComputedStyle(celebration).opacity || "0") > 0) {
    fadeOut(celebration, 400).then(() => runWinnerReveal(ffChampionTeamName));
    return;
  }

  if (winner && parseFloat(getComputedStyle(winner).opacity || "0") > 0) {
    clearTimeout(ffWinnerAutoTimer);
    ffWinnerAutoTimer = null;
    if (typeof ffStopWinnerCanvas === "function") {
      ffStopWinnerCanvas();
      ffStopWinnerCanvas = null;
    }
    showHUD();
    fadeOut(winner, 400).then(() => {
      winner.classList.remove("winner-reveal-active");
      return runMVPAnimation(ffMvpPlayers);
    });
    return;
  }

  if (mvp && parseFloat(getComputedStyle(mvp).opacity || "0") > 0) {
    fadeOut(mvp, 400);
    return;
  }
}

function setupKeyboardNavigation() {
  const ffNextBtn = document.getElementById("ffShowNextBtn");
  const ffPrevBtn = document.getElementById("ffShowPrevBtn");

  if (ffNextBtn) ffNextBtn.onclick = handleNextStage;
  if (ffPrevBtn) ffPrevBtn.onclick = handlePrevStage;

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowRight" || ev.key === "Enter") {
      ev.preventDefault();
      handleNextStage();
    } else if (ev.key === "ArrowLeft") {
      ev.preventDefault();
      handlePrevStage();
    }
  });
}

/* ============================================================
   MAIN SEQUENCE
   ============================================================ */

async function runShow() {
  ffPointsTableShown = false;

  // Required flow: intro -> MVP (only on 6-match milestone) -> champion -> points table
  ffMatchSixMilestone = isMultipleOfSixMatches();
  ffMvpPlayers = getMVPData();

  const champion = getChampionTeam();
  if (champion) ffChampionTeamName = champion.n;

  // Skip the mapping/boot screen and start directly with the show intro.
  document.getElementById("fadeOverlay").style.opacity = 0;

  // Animated background fades in
  const bg = document.getElementById("animBg");
  bg.style.transition = "opacity 0.8s";
  bg.style.opacity = 1;
  showHUD();

  await runDropIntro();

  // Show the animated top-five MVP scene before the Table Toppers reveal.
  await runMVPAnimation(ffMvpPlayers);

  // Stage 5: Champion reveal
  await runWinnerReveal(ffChampionTeamName);

  // Stage 6: Points table
  await runPointsTable();
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    // Seed overlay data from URL before anything reads localStorage (OBS fix)
    await seedOverlayFromUrl();
    await loadShowFromSession();

    // Preload points table iframe with encoded data params
    const frame = document.getElementById("pointsTableFrame");
    if (frame) {
      applyShowThemeToPointsFrame(frame);
      frame.src = getPointsTableUrl();
    }
    setupShowLiveRefresh();
    setupShowFooterCountryLogos();

    setupKeyboardNavigation();
    runShow().catch(err => {
      console.error("Show sequence failed:", err);
    });
  } catch (err) {
    console.error("Show failed to start:", err);
    const fade = document.getElementById("fadeOverlay");
    if (fade) fade.style.opacity = 0;
  }
});

