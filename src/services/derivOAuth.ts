import { apiFetch } from "@/services/apiClient";
import { useAuthStore, type UserProfile } from "@/stores/authStore";

export interface DerivOAuthClientConfig {
  configured: boolean;
  environment: string;
  app_id: string;
  client_id: string;
  authorize_url: string;
  redirect_uri: string;
  scopes: string;
}

export interface AuthSessionResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
}

const PKCE_STORAGE_KEY = "ti_deriv_pkce";

function randomHex(bytesLen: number): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function computeS256Challenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return base64UrlEncode(digest);
}

export async function fetchDerivOAuthClient(): Promise<DerivOAuthClientConfig> {
  return apiFetch<DerivOAuthClientConfig>("/api/v1/deriv/oauth/client", {}, false);
}

export async function startDerivOAuthPKCE(): Promise<{ started: boolean; reason?: string }> {
  const cfg = await fetchDerivOAuthClient();
  if (!cfg.configured || !cfg.client_id) {
    return {
      started: false,
      reason: "Deriv OAuth client_id is not configured on the backend yet.",
    };
  }

  const codeVerifier = randomHex(32); // 64 chars
  const state = randomHex(16); // 32 hex chars
  const codeChallenge = await computeS256Challenge(codeVerifier);
  const redirectUri = cfg.redirect_uri || `${window.location.origin}/deriv/callback`;

  sessionStorage.setItem(
    PKCE_STORAGE_KEY,
    JSON.stringify({ codeVerifier, state, redirectUri })
  );

  const params = new URLSearchParams({
    response_type: "code",
    client_id: cfg.client_id,
    redirect_uri: redirectUri,
    scope: cfg.scopes || "trade account_manage",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  window.location.href = `${cfg.authorize_url}?${params.toString()}`;
  return { started: true };
}

export async function exchangeDerivOAuthCode(
  code: string,
  state: string
): Promise<UserProfile> {
  const raw = sessionStorage.getItem(PKCE_STORAGE_KEY);
  if (!raw) {
    throw new Error("Missing PKCE verification state in sessionStorage.");
  }
  const saved = JSON.parse(raw) as {
    codeVerifier: string;
    state: string;
    redirectUri: string;
  };
  if (saved.state !== state) {
    throw new Error("OAuth state mismatch (CSRF check failed).");
  }
  sessionStorage.removeItem(PKCE_STORAGE_KEY);

  const session = await apiFetch<AuthSessionResponse>(
    "/api/v1/deriv/oauth/exchange",
    {
      method: "POST",
      body: JSON.stringify({
        code,
        code_verifier: saved.codeVerifier,
        state,
        redirect_uri: saved.redirectUri,
      }),
    },
    false
  );

  useAuthStore.getState().setSession(session.access_token, session.refresh_token, session.user);
  return session.user;
}

export async function startDevSandboxLogin(): Promise<UserProfile> {
  const session = await apiFetch<AuthSessionResponse>(
    "/api/v1/deriv/oauth/demo-session",
    { method: "POST" },
    false
  );
  useAuthStore.getState().setSession(session.access_token, session.refresh_token, session.user);
  return session.user;
}

export async function switchDerivAccount(loginId: string): Promise<UserProfile> {
  const user = await apiFetch<UserProfile>("/api/v1/accounts/switch", {
    method: "POST",
    body: JSON.stringify({ login_id: loginId }),
  });
  useAuthStore.getState().setUser(user);
  return user;
}

export async function logoutSession(): Promise<void> {
  try {
    await apiFetch("/api/v1/auth/logout", { method: "POST" }, false);
  } catch {
    // always clear client state
  } finally {
    useAuthStore.getState().clearSession();
  }
}
