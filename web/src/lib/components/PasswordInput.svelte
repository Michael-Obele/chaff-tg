<script lang="ts">
  import { Eye, EyeOff } from "@lucide/svelte";
  import type { HTMLInputAttributes } from "svelte/elements";
  import * as InputGroup from "$lib/components/ui/input-group/index.js";

  let {
    id,
    value = $bindable(),
    autocomplete,
    placeholder,
  }: {
    id: string;
    value: string;
    autocomplete?: HTMLInputAttributes["autocomplete"];
    placeholder?: string;
  } = $props();

  let visible = $state(false);
</script>

<InputGroup.Root class="h-11">
  <InputGroup.Input
    {id}
    type={visible ? "text" : "password"}
    {autocomplete}
    {placeholder}
    bind:value
  />
  <InputGroup.Addon align="inline-end">
    <InputGroup.Button
      type="button"
      variant="ghost"
      size="icon-sm"
      class="size-11"
      aria-label={visible ? "Hide password" : "Show password"}
      aria-pressed={visible}
      onclick={() => (visible = !visible)}
    >
      {#if visible}
        <EyeOff />
      {:else}
        <Eye />
      {/if}
    </InputGroup.Button>
  </InputGroup.Addon>
</InputGroup.Root>
