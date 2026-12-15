export function gamePage(
  p,
  source = __PLAYER__,
  notice = __NOTICE__,
  surfaces = typeof document === "undefined"
    ? ""
    : document.getElementById("surfaces").outerHTML,
) {
  const safe = (text) => text.replaceAll("<", "\\u003c");
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; connect-src data: blob:"><title>Pixel Player</title><style>body{margin:0;background:#171a1c;color:white;overflow:hidden;font:15px system-ui}canvas{width:100vw;height:100vh;outline:none}div{position:absolute;left:50%;transform:translateX(-50%);padding:9px 17px;background:#151819cd;border-radius:6px;pointer-events:none;text-align:center;max-width:80%;width:max-content;overflow-wrap:anywhere}#hud{top:18px}#legend{bottom:18px;font-size:12px}</style></head>
 <body>${surfaces}<canvas tabindex="0"></canvas><div id="hud">Starting Pixel</div><div id="legend">${p.layout === "Arrows" ? "Arrows" : "WASD"} move · Drag to look · Space jump · E interact · V view · R restart · P pause · B colliders</div>
 <script type="application/json" id="project">${safe(JSON.stringify(p))}</script>
 <script type="application/json" id="credits">${safe(JSON.stringify(notice))}</script>
 <script>${source.replaceAll(/<\/script/gi, "<\\/script")}</script></body></html>`;
}
