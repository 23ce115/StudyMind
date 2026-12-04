// Loads Google Identity Services once and renders the "Sign in with Google" button.
// Docs: https://developers.google.com/identity/gsi/web
let loading;
function loadScript() {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error("Couldn't load Google sign-in. Check your connection."));
    document.head.appendChild(s);
  });
  return loading;
}

export async function renderGoogleButton(el, clientId, onCredential) {
  await loadScript();
  const g = window.google.accounts.id;
  g.initialize({ client_id: clientId, callback: (r) => onCredential(r.credential), ux_mode: "popup" });
  el.innerHTML = "";
  g.renderButton(el, {
    theme: document.documentElement.dataset.theme === "dark" ? "filled_black" : "outline",
    size: "large",
    shape: "pill",
    text: "continue_with",
    width: Math.min(376, el.clientWidth || 376),
  });
}
