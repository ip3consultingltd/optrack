import { UserManager, WebStorageStateStore } from "oidc-client-ts";

export const teamMode = import.meta.env.VITE_TEAM_MODE === "true";
const authority = import.meta.env.VITE_OIDC_AUTHORITY || "";
const clientId = import.meta.env.VITE_OIDC_CLIENT_ID || "";
export const teamAuthConfigured = Boolean(teamMode && authority && clientId);

let manager;
export function getUserManager() {
  if (!teamAuthConfigured) throw new Error("Set VITE_OIDC_AUTHORITY and VITE_OIDC_CLIENT_ID to enable team sign-in.");
  if (!manager) manager = new UserManager({
    authority,
    client_id: clientId,
    redirect_uri: `${window.location.origin}/`,
    post_logout_redirect_uri: `${window.location.origin}/`,
    response_type: "code",
    scope: import.meta.env.VITE_OIDC_SCOPE || "openid profile email",
    userStore: new WebStorageStateStore({ store: window.sessionStorage }),
    stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
    automaticSilentRenew: false,
    monitorSession: false,
  });
  return manager;
}

export async function consumeSignInCallback(userManager) {
  const params = new URLSearchParams(window.location.search);
  if (!params.has("code") || !params.has("state")) return null;
  const user = await userManager.signinRedirectCallback();
  window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
  return user;
}
