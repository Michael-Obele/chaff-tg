<script lang="ts">
  import { toast } from "svelte-sonner";
  import { session } from "#lib/session.svelte";
  import { PHONE } from "#lib/env";
  import { info, step as trace } from "#lib/log";
  import PasswordInput from "#lib/components/PasswordInput.svelte";
  import * as Card from "#lib/components/ui/card";
  import * as Alert from "#lib/components/ui/alert";
  import { Button } from "#lib/components/ui/button";
  import { Input } from "#lib/components/ui/input";
  import { Label } from "#lib/components/ui/label";

  let value = $state(PHONE);

  const step = $derived(session.prompt);
  const copy = $derived(
    {
      phone: {
        label: "Phone number",
        hint: "Include the country code. Telegram sends the login code here once.",
        placeholder: "+234…",
        type: "tel",
        action: "Send code",
      },
      code: {
        label: "Login code",
        hint: "Telegram just sent this to your app or SMS.",
        placeholder: "12345",
        type: "text",
        action: "Continue",
      },
      password: {
        label: "Two-step password",
        hint: "The cloud password for this account.",
        placeholder: "••••••••",
        type: "password",
        action: "Sign in",
      },
    }[step],
  );

  const canSubmit = $derived(value.trim().length > 0);

  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    trace("form", `submit on the ${step} prompt`, { length: value.trim().length });
    session.answer(value.trim());
    value = "";
  }

  async function signIn() {
    info("form", "Sign in with Telegram clicked", {
      credentialsReady: session.credentialsReady,
    });
    const id = toast.loading("Connecting to Telegram…");
    await session.signIn();
    toast.dismiss(id);
    if (session.error) toast.error(session.error);
    else if (session.phase === "loading") toast.success("Signed in");
  }
</script>

{#if session.phase === "setup" && !session.awaiting}
  <Card.Root class="w-full max-w-md">
    <Card.Header>
      <Card.Title role="heading" aria-level={2}>Connect your account</Card.Title>
      <Card.Description>Your session stays in this browser. Nothing is sent to a server.</Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4">
      <Button class="w-full" onclick={signIn} disabled={!session.credentialsReady}>
        Sign in with Telegram
      </Button>
      {#if !session.credentialsReady}
        <p class="text-sm text-destructive">
          No Telegram credentials in this build. Fill <code>web/.env</code> and rebuild.
        </p>
      {/if}
    </Card.Content>
  </Card.Root>
{:else}
  <div class="flex w-full max-w-md flex-col gap-4">
    <Card.Root>
      <Card.Header>
        <Card.Title role="heading" aria-level={2}>Telegram sign in</Card.Title>
      </Card.Header>
      <Card.Content>
        <form class="space-y-4" onsubmit={submit}>
          <div class="space-y-1.5">
            <Label for="prompt">{copy.label}</Label>
            {#if step === "password"}
              <PasswordInput
                id="prompt"
                autocomplete="current-password"
                placeholder={copy.placeholder}
                bind:value
              />
            {:else}
              <Input
                id="prompt"
                type={copy.type}
                inputmode={step === "phone" ? "tel" : undefined}
                autocomplete="one-time-code"
                placeholder={copy.placeholder}
                class="h-11"
                bind:value
              />
            {/if}
            <p class="text-xs text-muted-foreground">{copy.hint}</p>
          </div>
          <Button type="submit" class="w-full" disabled={!canSubmit}>
            {copy.action}
          </Button>
        </form>
      </Card.Content>
    </Card.Root>

    {#if session.error}
      <Alert.Root variant="destructive">
        <Alert.Description>{session.error}</Alert.Description>
      </Alert.Root>
    {/if}
  </div>
{/if}
