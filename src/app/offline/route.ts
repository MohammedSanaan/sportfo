import { translate } from "@/i18n/dictionary";

export const dynamic = "force-static";

const t = (key: string) =>
  translate("en", `mobileModule.${key}`).replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

// Self-contained on purpose: the service worker stores this one response, so
// it must not depend on other files or on who is signed in.
export function GET() {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${t("offlineTitle")} | SportFo</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f7f9fc;color:#0b1220;font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:100%;max-width:360px}
.mark{width:48px;height:48px;border-radius:12px;background:#1d4fd8;color:#fff;font-weight:700;display:grid;place-items:center}
h1{margin:24px 0 8px;font-size:24px;line-height:1.25;letter-spacing:-.01em}
p{margin:0 0 24px;color:#4b5563}
button{width:100%;min-height:48px;border:0;border-radius:12px;background:#1d4fd8;color:#fff;font:inherit;font-weight:600;cursor:pointer}
button:focus-visible{outline:3px solid #93b4fd;outline-offset:2px}
</style>
</head>
<body>
<main>
<div class="mark" aria-hidden="true">SF</div>
<h1>${t("offlineTitle")}</h1>
<p>${t("offlineBody")}</p>
<button type="button" id="retry">${t("tryAgain")}</button>
</main>
<script>
var retry=function(){location.pathname==="/offline"?location.replace("/"):location.reload()};
document.getElementById("retry").addEventListener("click",retry);
addEventListener("online",retry);
</script>
</body>
</html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
