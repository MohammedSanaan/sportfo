// The only page bundled in the app. Capacitor shows it when the web app
// can't be reached (and, on Android, when a full page load returns an error).
// It has no access to native functions and needs no network.
export function errorPage(origin) {
  const home = JSON.stringify(`${origin}/workspace`).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SportFo</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #f7f9fc; color: #0b1220; font: 16px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { width: 100%; max-width: 360px; }
  .mark { width: 48px; height: 48px; border-radius: 12px; background: #1d4fd8; color: #fff; font-weight: 700; display: grid; place-items: center; }
  h1 { margin: 24px 0 8px; font-size: 24px; line-height: 1.25; letter-spacing: -0.01em; }
  p { margin: 0 0 24px; color: #4b5563; }
  button { width: 100%; min-height: 48px; border: 0; border-radius: 12px; background: #1d4fd8; color: #fff; font: inherit; font-weight: 600; }
  button:disabled { opacity: .6; }
  button:focus-visible { outline: 3px solid #93b4fd; outline-offset: 2px; }
  [role=status] { min-height: 24px; margin-top: 12px; font-size: 14px; color: #4b5563; text-align: center; }
</style>
</head>
<body>
<main>
  <div class="mark" aria-hidden="true">SF</div>
  <h1>SportFo didn't load</h1>
  <p>Check your connection and try again. You're still signed in, and anything you already saved is safe.</p>
  <button type="button" id="retry">Try again</button>
  <div role="status" id="status"></div>
</main>
<script>
  var home = ${home};
  var button = document.getElementById("retry");
  var status = document.getElementById("status");
  function retry() {
    if (navigator.onLine === false) { status.textContent = "You're still offline."; return; }
    button.disabled = true;
    status.textContent = "Connecting";
    location.replace(home);
  }
  button.addEventListener("click", retry);
  window.addEventListener("online", retry);
</script>
</body>
</html>
`;
}
