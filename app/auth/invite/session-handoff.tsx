"use client";

import { useEffect, useState } from "react";

export function InviteSessionHandoff({ quiet = false }: { quiet?: boolean }) {
  const [error, setError] = useState("");
  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    if (fragment.get("error_code") || fragment.get("error")) {
      window.history.replaceState(null, "", window.location.pathname);
      window.location.replace("/admin/login?error=" + encodeURIComponent("Invitation link expired or is invalid. Ask the owner to resend the invitation from Staff."));
      return;
    }
    const access_token = fragment.get("access_token");
    const refresh_token = fragment.get("refresh_token");
    if (!access_token || !refresh_token) {
      if (!quiet) queueMicrotask(() => setError("This invitation link is incomplete or expired. Ask the owner to resend it."));
      return;
    }
    window.history.replaceState(null, "", window.location.pathname);
    fetch("/auth/invite/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ access_token, refresh_token }) })
      .then((response) => { if (!response.ok) throw new Error(); window.location.replace("/admin/invite/accept"); })
      .catch(() => setError("Could not open this invitation. Ask the owner to resend it."));
  }, [quiet]);
  if (quiet) return null;
  return <main className="admin-login-page"><section className="admin-login-card" role="status"><h1>{error ? "Invitation problem" : "Opening your invitation…"}</h1><p>{error || "Securing your staff session and taking you to password setup."}</p>{!error && <span className="admin-loading-spinner" aria-hidden="true"/>}</section></main>;
}
