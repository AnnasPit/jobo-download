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
