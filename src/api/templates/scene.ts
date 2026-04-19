import { clientConfigJson } from "../../scene/config.js";
import type { ConfigRow } from "../../scene/types.js";

export function sceneTemplate(channel: string, cfg: ConfigRow): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Guildhall - ${channel}</title>
  <style>
    * { margin: 0; padding: 0; }
    body { background: transparent; overflow: hidden; }
    canvas { display: block; }
  </style>
</head>
<body>
  <canvas id="scene"></canvas>
  <script>
    window.GUILDHALL_CONFIG = ${clientConfigJson(channel, cfg)};
  </script>
  <script type="module" src="/js/renderer.js"></script>
</body>
</html>`;
}
