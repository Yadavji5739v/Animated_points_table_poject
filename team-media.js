/* =====================================================================
   TEAM FLAG & LOGO IMAGE SETTINGS (Used by ver.html and bg.html)
   ---------------------------------------------------------------------
   Drop your image files into:
     - assets/country/   -> Country flag images
     - assets/logo/      -> Team logo images

   Then type the EXACT filename (with extension, e.g. .png / .jpg / .webp)
   in EITHER section below:

   OPTION A (Recommended): Match by TEAM NAME
     Logos stay attached to the right team even when rankings change!
     Example:
       "S8UL": { country: "india.png", logo: "s8ul.png" },

   OPTION B: Match by RANK NUMBER (1 to 18)
     Used automatically if a team is not listed in Option A.
     Just save images as 1.png, 2.png, ... OR change the filenames below.
   ===================================================================== */

// OPTION A: Match by Team Name (UPPERCASE team name as shown in table)
window.TEAM_MEDIA_BY_NAME = {
  "iQOO TOTAL GAMING":  { aliases: ["IQOO TG", "TG", "TG ESPORTS", "TOTAL GAMING"], country: "india.png", logo: "iqoo-total-gaming.png" },
  "GODLIKE ESPORTS":    { aliases: ["GL", "GODLIKE", "GODL"],         country: "india.png",       logo: "godlike-esports.png" },
  "RNT XSPARK":         { aliases: ["RNT", "RNTX", "RNT ESPORTS", "RNT XSPARK"], country: "india.png",       logo: "rnt-xspark.png" },
  "MUNNA BHAI GAMING":  { aliases: ["MBG", "MUNNA BHAI", "MUNNA"],    country: "india.png",       logo: "munna-bhai-gaming.png" },
  "WAG":                { aliases: ["WAG ESPORTS"],                    country: "vietnam.webp",   logo: "wag.png" },
  "TITANIC ESP":        { aliases: ["TT", "TTN", "TITANIC", "TITANIC ESPORTS"], country: "thailand.webp", logo: "titanic-esp.png" },

  "iQOO OG X ELITE":    { aliases: ["IQOO OG", "OG ELITE", "OG", "IQOO OG X", "IQOO OGXELITE", "IQOOOGXELITE"], country: "india.png", logo: "iqoo-og-x-elite.png" },
  "CLUTZA ESPORTS":     { aliases: ["CTZ", "CLUTZA"],                  country: "india.png",       logo: "clutza-esports.png" },
  "INFINITY ESP":       { aliases: ["INF", "INFINITY"],                country: "bangladesh.jpg", logo: "infinity-esp.png" },
  "TEAM FLASH":         { aliases: ["TF", "FL","FLASH"],                    country: "vietnam.webp",   logo: "team-flash.png" },
  "BTR ACADEMY":        { aliases: ["BTR", "BIGETRON", "BIGETRON ACADEMY"], country: "indonesia.webp", logo: "btr-academy.png" },
  "SINGH GAMING":       { aliases: ["SINGH", "SINGH GAMING ESPORTS"],  country: "india.png",       logo: "singh-gaming.png" },

  "TEAM APEX GAMING":   { aliases: ["TEAM APEX", "APEX GAMING", "TAG", "APEX"], country: "india.png", logo: "team-apex-gaming.jpeg" },
  "NG PROS":            { aliases: ["NG", "NONSTOP PROS", "NONSTOP GAMING"], country: "india.png", logo: "ng-pros.png" },
  "DRS GAMING":         { aliases: ["DRS", "DRS ESPORTS"],             country: "nepal.jpg", logo: "drs-gaming.png" },
  "AVIDA":              { aliases: ["AVIDA ESPORTS","AVD"],                    country: "thailand.webp", logo: "avida.png" },
  "DESI GAMER ESPORT":  { aliases: ["DESI GAMER", "DG", "DESI GAMER ESPORTS"], country: "india.png", logo: "desi-gamer-esport.png" },
  "GOW":                { aliases: ["GOW ESPORTS"],                      country: "vietnam.webp", logo: "gow.png" },

  "RESURRECTION ESP":   { aliases: ["RESURRECTION", "RES", "RES ESPORTS"], country: "india.png", logo: "resurrection-esp.png" },
  "S8UL ESPORTS":       { aliases: ["S8UL", "S8UL ESP"],                 country: "india.png", logo: "s8ul-esports.png" },
  "HOTSHOT":            { aliases: ["HOTSHOTS","HS", "HOTSHOT ESPORTS"],       country: "pakistan.webp", logo: "hotshot.jpg" },
  "HORAA ESP":          { aliases: ["HORAA","HORA", "HORAA ESPORTS"],            country: "nepal.jpg", logo: "horaa-esp.png" },
  "P ESPORTS":          { aliases: ["P ESP", "PE", "P ESPORT"],           country: "vietnam.webp", logo: "p-esports.jpg" },
  "DESI CHHORA ESP":    { aliases: ["DESI CHHORA", "DCE", "DESI CHHORA ESPORTS"], country: "india.png", logo: "desi-chhora-esp.png" }
};

// Canonical player name -> alternate spellings found in match logs.
window.PLAYER_NAME_ALIASES_BY_TEAM = {
  "GOW": {
    "PICIU": ["PCU"]
  },
  "CLUTZA ESPORTS": {
    "CTZ.BULLY": ["CTZ-BULLY07"],
    "CTZ.SHUBH": ["CTZ.SHUBH25"]
  }
};

const normalizeTeamMediaName = value => String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const resolveTeamMediaEntry = teamName => {
  const normalizedName = normalizeTeamMediaName(teamName);
  if (!normalizedName) return null;

  const entries = Object.entries(window.TEAM_MEDIA_BY_NAME || {});
  const exactMatch = entries.find(([name, media]) =>
    normalizeTeamMediaName(name) === normalizedName ||
    (media.aliases || []).some(alias => normalizeTeamMediaName(alias) === normalizedName)
  );
  if (exactMatch) return exactMatch;

  if (normalizedName.length < 3) return null;

  const partialMatches = entries.filter(([name, media]) => {
    const candidates = [name, ...(media.aliases || [])].map(normalizeTeamMediaName);
    return candidates.some(candidate =>
      candidate.length >= 3 &&
      (candidate.includes(normalizedName) || normalizedName.includes(candidate))
    );
  });

  return partialMatches.length === 1 ? partialMatches[0] : null;
};

const normalizePlayerAliasName = value => String(value || "")
  .normalize("NFKC")
  .trim()
  .toUpperCase()
  .replace(/[^A-Z0-9]+/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const getCanonicalPlayerTeamName = teamName => {
  const match = resolveTeamMediaEntry(teamName);
  return match ? match[0] : String(teamName || "").trim();
};

window.resolvePlayerNameAlias = (teamName, playerName) => {
  const canonicalTeam = getCanonicalPlayerTeamName(teamName);
  const aliases = (window.PLAYER_NAME_ALIASES_BY_TEAM || {})[canonicalTeam] || {};
  const normalizedName = normalizePlayerAliasName(playerName);
  const match = Object.entries(aliases).find(([canonicalName, variants]) =>
    normalizePlayerAliasName(canonicalName) === normalizedName ||
    (Array.isArray(variants) && variants.some(variant =>
      normalizePlayerAliasName(variant) === normalizedName
    ))
  );
  return match ? match[0] : String(playerName || "").trim();
};

window.getMvpPlayerDataKey = (teamName, playerName) => {
  const canonicalTeam = getCanonicalPlayerTeamName(teamName);
  const canonicalPlayer = window.resolvePlayerNameAlias(canonicalTeam, playerName);
  return `${normalizePlayerAliasName(canonicalTeam)}::${normalizePlayerAliasName(canonicalPlayer)}`;
};

window.normalizeMvpPlayerData = data => {
  const normalizedPlayers = {};

  Object.values(data || {}).forEach(player => {
    if (!player || !String(player.name || "").trim()) return;

    const team = getCanonicalPlayerTeamName(player.team);
    const name = window.resolvePlayerNameAlias(team, player.name);
    const key = window.getMvpPlayerDataKey(team, name);
    const kills = Number(player.kills);
    const rank = Number(player.bestTeamRank);
    const normalizedPlayer = {
      ...player,
      name,
      team,
      kills: Number.isFinite(kills) ? kills : 0,
      bestTeamRank: Number.isFinite(rank) && rank > 0 ? rank : 999
    };
    const existingPlayer = normalizedPlayers[key];

    if (!existingPlayer) {
      normalizedPlayers[key] = normalizedPlayer;
      return;
    }

    existingPlayer.kills += normalizedPlayer.kills;
    existingPlayer.bestTeamRank = Math.min(existingPlayer.bestTeamRank, normalizedPlayer.bestTeamRank);
  });

  return normalizedPlayers;
};

window.resolveTeamMediaByName = teamName => {
  const match = resolveTeamMediaEntry(teamName);
  return match ? match[1] : null;
};

window.resolveTeamDisplayName = teamName => {
  const originalName = String(teamName || "").trim();
  const match = resolveTeamMediaEntry(originalName);
  if (!match) return originalName;

  const canonicalName = match[0];
  return normalizeTeamMediaName(canonicalName) === "IQOO TOTAL GAMING" ? "IQOO TG" : canonicalName;
};

// OPTION B: Match by Rank Position (1 to 12 for ver.html, 1 to 18 for bg.html)
// Files are loaded from: assets/country/<country> and assets/logo/<logo>
window.TEAM_MEDIA_BY_RANK = {
  1:  { country: "1.png",  logo: "1.png"  },
  2:  { country: "2.png",  logo: "2.png"  },
  3:  { country: "3.png",  logo: "3.png"  },
  4:  { country: "4.png",  logo: "4.png"  },
  5:  { country: "5.png",  logo: "5.png"  },
  6:  { country: "6.png",  logo: "6.png"  },
  7:  { country: "7.png",  logo: "7.png"  },
  8:  { country: "8.png",  logo: "8.png"  },
  9:  { country: "9.png",  logo: "9.png"  },
  10: { country: "10.png", logo: "10.png" },
  11: { country: "11.png", logo: "11.png" },
  12: { country: "12.png", logo: "12.png" },
  13: { country: "13.png", logo: "13.png" },
  14: { country: "14.png", logo: "14.png" },
  15: { country: "15.png", logo: "15.png" },
  16: { country: "16.png", logo: "16.png" },
  17: { country: "17.png", logo: "17.png" },
  18: { country: "18.png", logo: "18.png" }
};
