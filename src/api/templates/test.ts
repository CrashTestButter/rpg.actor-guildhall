import { clientConfigJson } from "../../scene/config.js";
import type { ConfigRow } from "../../scene/types.js";

export function testTemplate(channel: string, cfg: ConfigRow): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Guildhall TEST - ${channel}</title>
  <style>
    * { margin: 0; padding: 0; }
    body { overflow: hidden; background: #1a1a2e; }
    .checkerboard {
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background-image:
        linear-gradient(45deg, #222 25%, transparent 25%),
        linear-gradient(-45deg, #222 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, #222 75%),
        linear-gradient(-45deg, transparent 75%, #222 75%);
      background-size: 32px 32px;
      background-position: 0 0, 0 16px, 16px -16px, -16px 0;
      background-color: #333;
    }
    canvas { display: block; position: relative; z-index: 1; }
    .test-banner {
      position: fixed; top: 10px; left: 10px; z-index: 10;
      background: rgba(0,0,0,0.8); color: #fff; padding: 8px 16px;
      border-radius: 6px; font: 14px monospace;
    }
    .test-banner a { color: #7c5cbf; }
  </style>
</head>
<body>
  <div class="checkerboard"></div>
  <div class="test-banner">
    TEST MODE - checkerboard shows transparent areas
    &nbsp;|&nbsp; <a href="/scene/${encodeURIComponent(channel)}">OBS version</a>
  </div>
  <canvas id="scene"></canvas>
  <script>
    window.GUILDHALL_CONFIG = ${clientConfigJson(channel, cfg)};
  </script>
  <script type="module" src="/js/renderer.js"></script>
</body>
</html>`;
}
