<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { session } from "#lib/session.svelte";
  import { adminSession, adminSignOut } from "#lib/auth-client";
  import SignIn from "#lib/components/SignIn.svelte";
  import ChatList from "#lib/components/ChatList.svelte";
  import Review from "#lib/components/Review.svelte";
  import Results from "#lib/components/Results.svelte";
  import AppBar from "#lib/components/AppBar.svelte";
  import { Button } from "#lib/components/ui/button";
  import LogOut from "@lucide/svelte/icons/log-out";
  import { Skeleton } from "#lib/components/ui/skeleton";
  import { Progress } from "#lib/components/ui/progress";
  import * as Alert from "#lib/components/ui/alert";
  import { persisted } from "#lib/persisted";

  const isIds = (v: unknown): v is number[] =>
    Array.isArray(v) && v.every((n) => typeof n === "number" && Number.isFinite(n));

  class PersistedSelection {
    #saved = persisted<number[]>("chaff.selection.v1", [], isIds);
    #value = $state<Set<number>>(new Set(this.#saved.current));
    get current() {
      return this.#value;
    }
    set current(next: Set<number>) {
      this.#value = next;
      this.#saved.current = [...next];
    }
  }

  const picked = new PersistedSelection();
  let mode = $state<"list" | "review">("list");

  /**
   * Catches what the server redirect cannot: a cookie expired mid-visit, or a
   * client-side return to `/`. Nothing Telegram renders until this answers.
   */
  let gate = $state<"checking" | "open">("checking");

  onMount(async () => {
    if (!(await adminSession())) {
      await goto("/login", { replace: true });
      return;
    }
    gate = "open";
  });

  /** Both doors: the IndexedDB session is the account, the cookie is the gate. */
  async function signOutAll() {
    await session.signOut();
    await adminSignOut();
    gate = "checking";
    await goto("/login", { replace: true });
  }

  const chosen = $derived(session.dialogs.filter((c) => picked.current.has(c.id)));

  async function leaveNow() {
    await session.leave(chosen);
    picked.current = new Set();
    mode = "list";
  }

  function reset() {
    session.phase = "ready";
    mode = "list";
  }
</script>

<svelte:head>
  <title>chaff — leave the chaff behind</title>
</svelte:head>

<AppBar>
  {#snippet account()}
    {#if gate === "open"}
      {#if session.me}
        <span class="hidden max-w-40 items-center truncate rounded-md bg-muted px-2.5 text-xs text-muted-foreground sm:inline-flex">
          {session.me.username ? `@${session.me.username}` : session.me.name}
        </span>
      {/if}
      <Button
        variant="ghost"
        size="sm"
        class="h-11 gap-1.5 px-2 sm:h-9"
        onclick={signOutAll}
        aria-label="Sign out"
      >
        <LogOut class="size-4" />
        <span class="hidden sm:inline">Sign out</span>
      </Button>
    {/if}
  {/snippet}
</AppBar>

<main class="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-4xl flex-col gap-6 px-4 py-6 sm:px-6">
  {#if gate === "checking"}
    <div class="flex flex-col items-center gap-3 py-16" aria-busy="true">
      <Skeleton class="h-4 w-48" />
      <p class="text-center text-sm text-muted-foreground">Checking your session…</p>
    </div>
  {:else if session.phase === "setup" || session.phase === "signin"}
    <SignIn />
  {:else if session.phase === "loading"}
    <div class="flex flex-col items-center gap-3 py-16" aria-busy="true">
      <Skeleton class="h-4 w-64" />
      <Progress class="w-64" aria-label="Reading dialogs" />
      <p class="text-center text-sm text-muted-foreground">
        Reading your dialogs… {session.loaded.toLocaleString()} so far
      </p>
    </div>
  {:else if session.phase === "ready" && mode === "list"}
    <ChatList dialogs={session.dialogs} bind:selection={picked.current} onReview={() => (mode = "review")} />
  {:else if session.phase === "ready" && mode === "review"}
    <Review chats={chosen} onBack={() => (mode = "list")} onLeave={leaveNow} />
  {:else if session.phase === "leaving"}
    <div class="flex flex-col items-center gap-3 py-16" aria-busy="true">
      <Skeleton class="h-4 w-56" />
      <Progress
        class="w-64"
        aria-label="Leaving chats"
        value={chosen.length ? Math.round((session.results.length / chosen.length) * 100) : 0}
      />
      <p class="text-center text-sm text-muted-foreground">
        Leaving… {session.results.length} of {chosen.length} done
      </p>
    </div>
  {:else if session.phase === "done"}
    <Results results={session.results} onDone={reset} />
  {/if}

  {#if gate === "open" && session.error && session.phase === "ready"}
    <Alert.Root variant="destructive">
      <Alert.Description>{session.error}</Alert.Description>
    </Alert.Root>
  {/if}
</main>
