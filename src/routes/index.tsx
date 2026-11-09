import { createFileRoute } from "@tanstack/react-router";
import { SignInGate } from "@/lib/auth/gates";
import { GROK_PROVIDERS, signIn } from "@/lib/auth/client";
import { JoBoApp } from "@/components/jobo/JoBoApp";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <SignInGate fallback={<Door />}>
      <JoBoApp />
    </SignInGate>
  );
}

function Door() {
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-6 text-fg">
      <div className="w-full max-w-sm space-y-4">
        <p className="font-display text-4xl">JoBo</p>
        <p className="text-sm text-muted">Melde dich an, um Plätze, Leute und Ergebnisse zu sehen.</p>
        {GROK_PROVIDERS.map((p) => (
          <button
            key={p.providerId}
            type="button"
            onClick={() => signIn(p.providerId, { callbackURL: "/" })}
            className="h-12 w-full rounded-card bg-line font-medium text-bg"
          >
            Weiter mit {p.label}
          </button>
        ))}
      </div>
    </main>
  );
}
