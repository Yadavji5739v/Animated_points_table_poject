Add each player's portrait inside that player's team folder.
Name the image with the player's in-game name, for example:

  assets/player-images/S8UL ESPORTS/PlayerName.png

PNG, JPG, JPEG, and WEBP are supported. Spaces, underscores, and hyphens
in the filename are accepted. The page also matches close player-name
variants against player-image-index.js. After adding or renaming photos,
run generate-player-image-index.ps1 from the project folder to refresh that
index. Transparent background-removed copies are stored in
assets/player-cutouts/; the originals in this folder are unchanged. If no
matching portrait is found, the page uses assets/player-placeholder.svg.
