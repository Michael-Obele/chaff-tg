<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { adminSession, adminSignIn } from "#lib/auth-client";
  import { info, step as trace } from "#lib/log";
  import AppBar from "#lib/components/AppBar.svelte";
  import PasswordInput from "#lib/components/PasswordInput.svelte";
  import * as Card from "#lib/components/ui/card";
  import { Button } from "#lib/components/ui/button";
  import { Input } from "#lib/components/ui/input";
  import { Label } from "#lib/components/ui/label";
  import * as Alert from "#lib/components/ui/alert";

  let email = $state("");
  let password = $state("");
  let error = $state<string | null>(null);
  let busy = $state(false);

  const canSubmit = $derived(email.trim().length > 0 && password.length > 0);

  onMount(async () => {
    // Already through the door: there is nothing to ask.
    if (await adminSession()) await goto("/", { replace: true });
  });

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!canSubmit || busy) return;
    busy = true;
    error = null;
    trace("login", "form submitted", { email: email.trim() });
    const result = await adminSignIn(email.trim(), password);
    busy = false;
    if (result.ok) {
      info("login", "redirecting to the app");
      await goto("/", { replace: true });
      return;
    }
    error = result.error;
    password = "";
  }
</script>

<svelte:head>
  <title>chaff — sign in</title>
</svelte:head>

<AppBar />

<main class="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-4xl flex-col gap-6 px-4 py-6 sm:px-6">
  <div class="flex w-full max-w-md flex-col gap-4">
    <Card.Root>
      <Card.Header>
        <Card.Title role="heading" aria-level={2}>Sign in</Card.Title>
        <Card.Description>
          This deployment has one account. It comes from <code>web/.env</code> and is created by
          <code>bun run db:seed</code> — there is no sign-up here.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <form class="space-y-4" onsubmit={submit}>
          <div class="space-y-1.5">
            <Label for="email">Email</Label>
            <Input
              id="email"
              type="email"
              autocomplete="username"
              autocapitalize="none"
              spellcheck="false"
              class="h-11"
              bind:value={email}
            />
          </div>

          <div class="space-y-1.5">
            <Label for="password">Password</Label>
            <PasswordInput id="password" autocomplete="current-password" bind:value={password} />
          </div>

          <Button type="submit" class="h-11 w-full" disabled={!canSubmit || busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </Card.Content>
    </Card.Root>

    {#if error}
      <Alert.Root variant="destructive">
        <Alert.Description>{error}</Alert.Description>
      </Alert.Root>
    {/if}
  </div>
</main>
