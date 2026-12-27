const MVP_STORAGE_KEY = "ff_mvp_players";
const REVEAL_DELAYS = {
  5: "0s",
  4: "2s",
  3: "4s",
  2: "6s",
  1: "11.5s"
};
const RANK_ORDER = [5, 4, 3, 2, 1];

function scaleAnimationPoster() {
  const poster = document.getElementById("animationPoster");
  if (!poster) return;
  const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  poster.style.transform = `scale(${scale})`;
}

function readMvpPlayers() {
  let players;
  const suppliedPlayers = new URLSearchParams(window.location.search).get("players");

  if (suppliedPlayers) {
    try {
      players = JSON.parse(suppliedPlayers);
      if (!Array.isArray(players)) throw new TypeError("MVP data must be an array.");
    } catch (error) {
      console.warn("Could not read MVP data from the show URL; using saved MVP data.", error);
      players = Object.values(JSON.parse(localStorage.getItem(MVP_STORAGE_KEY) || "{}"));
    }
  } else {
    players = Object.values(JSON.parse(localStorage.getItem(MVP_STORAGE_KEY) || "{}"));
  }

  return players
    .filter(player => player && player.name)
    .sort((a, b) =>
      (Number(b.kills) || 0) - (Number(a.kills) || 0) ||
      (Number(a.bestTeamRank) || 999) - (Number(b.bestTeamRank) || 999)
    )
    .slice(0, 5);
}

function createPlayerCard(player, rank) {
  const card = document.createElement("article");
  card.className = `animated-player rank-${rank}`;
  card.style.setProperty("--reveal-delay", REVEAL_DELAYS[rank]);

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
}

function renderMvpAnimation() {
  const container = document.getElementById("animatedMvpPlayers");
  if (!container) return;

  const players = readMvpPlayers();
  const cards = RANK_ORDER.map(rank => {
    const player = players[rank - 1] || {
      name: `PLAYER ${rank}`,
      team: "TEAM",
      kills: 0
    };
    return createPlayerCard(player, rank);
  });
  container.replaceChildren(...cards);
}

window.addEventListener("resize", scaleAnimationPoster);
window.addEventListener("storage", event => {
  if (event.key === MVP_STORAGE_KEY) renderMvpAnimation();
});
document.addEventListener("DOMContentLoaded", () => {
  scaleAnimationPoster();
  renderMvpAnimation();
});
