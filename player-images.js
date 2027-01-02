(() => {
  const GITHUB_LFS_MEDIA_BASE =
    "https://media.githubusercontent.com/media/Yadavji5739v/Animated_points_table_poject/main";
  const playerImageAliases = {
    "BTR ACADEMY": {
      ELJIEE: "ejlie.jpg"
    },
    "P ESPORTS": {
      ZEREFTOP1VN: "Zeref.PNG",
      CTUANCONDOG: "CTUAN.png"
    },
    "NG PROS": {
      ARSH: "arsh.png",
      WHTGHOST: "Wildfox .jpg"
    },
    "iQOO TOTAL GAMING": {
      MAF: "mafia.png"
    },
    "TEAM APEX GAMING": {
      KDGOD: "god.png"
    }
  };
  const normalize = value => String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const compact = value => normalize(value).replace(/\s/g, "");
  const tokens = value => normalize(value)
    .split(" ")
    .map(token => token.replace(/\d+$/, ""))
    .filter(token => token.length >= 3);

  const getTeamNameTokens = teamFolder => {
    const media = (window.TEAM_MEDIA_BY_NAME || {})[teamFolder] || {};
    return new Set([teamFolder, ...(media.aliases || [])].flatMap(tokens));
  };

  const getTeamFolder = teamName => {
    const normalizedTeam = normalize(teamName);
    const matchedTeam = Object.entries(window.TEAM_MEDIA_BY_NAME || {}).find(([name, media]) =>
      normalize(name) === normalizedTeam ||
      (media.aliases || []).some(alias => normalize(alias) === normalizedTeam)
    );
    return matchedTeam ? matchedTeam[0] : String(teamName || "").trim();
  };

  const getImagePath = (teamFolder, fileName) =>
    `assets/player-images/${encodeURIComponent(teamFolder)}/${encodeURIComponent(fileName)}`;
  const getCutoutPath = (teamFolder, fileName) =>
    `assets/player-cutouts/${encodeURIComponent(teamFolder)}/${encodeURIComponent(fileName.replace(/\.[^.]+$/, ".png"))}`;
  const getGitHubMediaPath = source =>
    /^assets\/player-(?:images|cutouts)\//.test(source)
      ? `${GITHUB_LFS_MEDIA_BASE}/${source}`
      : null;
  const getTeamImageFiles = teamName => {
    const teamFolder = getTeamFolder(teamName);
    return (window.PLAYER_IMAGE_INDEX || {})[teamFolder] || [];
  };

  const similarity = (left, right) => {
    if (!left || !right) return 0;
    if (left === right) return 1;
    if (left.startsWith(right) || right.startsWith(left)) {
      return Math.min(left.length, right.length) / Math.max(left.length, right.length);
    }

    const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
    for (let leftIndex = 1; leftIndex <= left.length; leftIndex++) {
      let diagonal = previous[0];
      previous[0] = leftIndex;
      for (let rightIndex = 1; rightIndex <= right.length; rightIndex++) {
        const above = previous[rightIndex];
        previous[rightIndex] = Math.min(
          previous[rightIndex] + 1,
          previous[rightIndex - 1] + 1,
          diagonal + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1)
        );
        diagonal = above;
      }
    }

    return 1 - previous[right.length] / Math.max(left.length, right.length);
  };

  const findClosestImage = (teamName, playerName) => {
    const teamFolder = getTeamFolder(teamName);
    const imageFiles = getTeamImageFiles(teamFolder);
    const allPlayerTokens = tokens(playerName);
    const teamTokens = getTeamNameTokens(teamFolder);
    const identifyingTokens = allPlayerTokens.filter(token => !teamTokens.has(token));
    const playerTokens = identifyingTokens.length ? identifyingTokens : allPlayerTokens;
    const aliasedImage = playerTokens
      .map(token => (playerImageAliases[teamFolder] || {})[token])
      .find(Boolean);
    if (aliasedImage) return aliasedImage;

    const closestImage = imageFiles
      .map(fileName => {
        const fileStem = fileName.replace(/\.[^.]+$/, "");
        const fileTokens = tokens(fileStem);
        const score = Math.max(
          similarity(compact(playerName), compact(fileStem)),
          ...playerTokens.flatMap(playerToken =>
            fileTokens.map(fileToken => similarity(playerToken, fileToken))
          )
        );
        return { fileName, score };
      })
      .sort((left, right) => right.score - left.score)[0];

    return closestImage && closestImage.score >= 0.7 ? closestImage.fileName : null;
  };

  const setImageSourceFallbacks = (image, sources) => {
    const orderedSources = [...new Set(sources.filter(Boolean).flatMap(source =>
      [source, getGitHubMediaPath(source)].filter(Boolean)
    ))];
    let nextSource = 0;

    const loadNextSource = () => {
      if (nextSource < orderedSources.length) {
        image.src = orderedSources[nextSource++];
        return;
      }

      image.removeEventListener("error", loadNextSource);
      image.classList.add("is-placeholder");
      if (image.parentElement) {
        image.parentElement.classList.add("has-player-placeholder");
      } else {
        image.addEventListener("load", () => {
          if (image.parentElement) image.parentElement.classList.add("has-player-placeholder");
        }, { once: true });
      }
      image.src = "assets/player-placeholder.png?v=4";
    };

    image.addEventListener("error", loadNextSource);
    loadNextSource();
  };

  window.getTeamPlayerImages = teamName => {
    const teamFolder = getTeamFolder(teamName);
    const fileNames = [...new Set([
      ...getTeamImageFiles(teamName),
      ...Object.values(playerImageAliases[teamFolder] || {})
    ])];
    return fileNames.map(fileName => ({
      fileName,
      playerName: fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim()
    }));
  };
  window.findClosestTeamPlayerImage = findClosestImage;
  window.setPlayerImageFile = (image, teamName, fileName) => {
    if (!image || !fileName) return;
    const teamFolder = getTeamFolder(teamName);
    setImageSourceFallbacks(image, [
      getCutoutPath(teamFolder, fileName),
      getImagePath(teamFolder, fileName)
    ]);
  };
  window.setPlayerPortrait = (image, teamName, playerName) => {
    if (!image) return;

    const teamFolder = getTeamFolder(teamName);
    const matchingFile = findClosestImage(teamName, playerName);
    const directNames = [...new Set([
      String(playerName || "").trim(),
      String(playerName || "").trim().replace(/\s+/g, "_"),
      String(playerName || "").trim().replace(/\s+/g, "-")
    ].filter(Boolean))];
    const directFiles = directNames.flatMap(name =>
      [".png", ".jpg", ".jpeg", ".webp"].map(extension => `${name}${extension}`)
    );
    const indexedSources = matchingFile
      ? [getCutoutPath(teamFolder, matchingFile), getImagePath(teamFolder, matchingFile)]
      : [];
    const directSources = directFiles.flatMap(fileName => [
      getCutoutPath(teamFolder, fileName),
      getImagePath(teamFolder, fileName)
    ]);

    setImageSourceFallbacks(image, [...indexedSources, ...directSources]);
  };
})();
