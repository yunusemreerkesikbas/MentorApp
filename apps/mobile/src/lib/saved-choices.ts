import type { MutationObserverOptions, QueryClient, QueryKey } from "@tanstack/react-query";

/** A function, because the cache copies plain objects and a copy could not be found again. */
type Choice<Data> = (data: Data) => Data;
/** What the server last had, and the choices still on their way to it, oldest first. */
type Choices<Data> = { saved: Data; waiting: Choice<Data>[] };

// In the cache and not in the window, so that one closed and opened again during a save still knows it.
const choicesKey = (queryKey: QueryKey) => ["saved-choices", ...queryKey];

/** The screen always shows the saved data with the waiting choices on top. */
function show<Data>(client: QueryClient, queryKey: QueryKey, choices: Choices<Data>): void {
  client.setQueryData(choicesKey(queryKey), choices);
  client.setQueryData(queryKey, choices.waiting.reduce((data, choice) => choice(data), choices.saved));
}

/**
 * Saves a choice the moment it is made: the cache shows it at once, quick ones are sent one after
 * another, and a failed one goes without taking a later one with it. `save` resolves to the patch as
 * the server stored it.
 */
export function savedChoices<Data, Patch>(client: QueryClient, { queryKey, save, apply, onFail }: {
  queryKey: QueryKey;
  save: (patch: Patch) => Promise<Patch>;
  apply: (data: Data, patch: Patch) => Data;
  onFail: () => void;
}) {
  const read = () => client.getQueryData<Choices<Data>>(choicesKey(queryKey));
  const settle = (settled: Choice<Data> | undefined, change: (saved: Data) => Data) => {
    const choices = read();
    if (choices) {
      show(client, queryKey, { saved: change(choices.saved), waiting: choices.waiting.filter((choice) => choice !== settled) });
    }
  };
  return {
    scope: { id: [...queryKey, "save"].join("-") },
    mutationFn: save,
    onMutate: async (patch) => {
      // First, because cancelling a running fetch also puts its old data back.
      await client.cancelQueries({ queryKey });
      const before = read();
      const waiting = before?.waiting ?? [];
      const saved = before && waiting.length > 0 ? before.saved : client.getQueryData<Data>(queryKey);
      if (saved === undefined) return undefined;
      const choice: Choice<Data> = (data) => apply(data, patch);
      show(client, queryKey, { saved, waiting: [...waiting, choice] });
      return choice;
    },
    onSuccess: (stored, _, choice) => settle(choice, (saved) => apply(saved, stored)),
    onError: (_, __, choice) => {
      settle(choice, (saved) => saved);
      onFail();
    },
    // An earlier answer must not overwrite a choice that is still on its way.
    onSettled: () => { if (!read()?.waiting.length) void client.invalidateQueries({ queryKey }); },
  } satisfies MutationObserverOptions<Patch, Error, Patch, Choice<Data> | undefined>;
}

/** For a change the server has already made, such as a deleted row. */
export function patchSavedChoices<Data>(client: QueryClient, queryKey: QueryKey, change: (data: Data) => Data): void {
  const choices = client.getQueryData<Choices<Data>>(choicesKey(queryKey));
  if (choices?.waiting.length) show(client, queryKey, { ...choices, saved: change(choices.saved) });
  else client.setQueryData<Data>(queryKey, (data) => data && change(data));
}
