import { createFileRoute } from "@tanstack/react-router";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-6 text-fg">
      <div className="w-full max-w-sm space-y-4">
        <p className="font-display text-4xl">JoBo</p>
        <p className="text-sm text-muted">Konto nötig, damit Herausforderungen und Ergebnisse denselben Leuten gehören.</p>
        {authEnabled ? (
          GROK_PROVIDERS.map((p) => (
            <button
              key={p.providerId}
              type="button"
              onClick={() => signIn(p.providerId, { callbackURL: "/" })}
              className="h-12 w-full rounded-card bg-line font-medium text-bg"
            >
              Weiter mit {p.label}
            </button>
          ))
        ) : (
          <p className="text-sm text-muted">Anmeldung ist aus.</p>
        )}
      </div>
    </main>
  );
}
