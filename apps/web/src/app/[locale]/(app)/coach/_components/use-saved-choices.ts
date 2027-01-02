import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useMentorToast } from "@/lib/mentor-toast";

/**
 * Shared by every window: one that is closed and opened again while a save is under way must read and
 * write after it, or an old "remember" could land on top of a newer "do not".
 */
let writes: Promise<unknown> = Promise.resolve();

/**
 * Data whose choices save on tap: a choice shows at once, quick taps are sent one after another, and
 * a failed one goes without taking a later one with it.
 *
 * `load` has to keep its identity between renders. `save` resolves to the patch as the server stored it.
 */
export function useSavedChoices<Data, Patch>({
  load,
  save,
  apply,
}: {
  load: () => Promise<Data>;
  save: (patch: Patch) => Promise<Patch>;
  apply: (data: Data, patch: Patch) => Data;
}) {
  const t = useTranslations("coach_chat.calibration");
  const toast = useMentorToast();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const saved = useRef<Data | null>(null);
  /** Choices still on their way to the server, oldest first. */
  const waiting = useRef<Patch[]>([]);

  const fetchData = useCallback(
    () =>
      writes
        .then(load)
        .then((next) => {
          saved.current = next;
          setData(next);
        })
        .catch(() => setFailed(true)),
    [load],
  );
  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  function retry() {
    setFailed(false);
    void fetchData();
  }

  function show() {
    const base = saved.current;
    setData(base && waiting.current.reduce<Data>((data, patch) => apply(data, patch), base));
  }

  /** Resolves to whether the server took it. */
  function choose(patch: Patch): Promise<boolean> {
    waiting.current = [...waiting.current, patch];
    show();
    const result = writes.then(async () => {
      try {
        const stored = await save(patch);
        if (saved.current) saved.current = apply(saved.current, stored);
        return true;
      } catch {
        toast.error({ title: t("error") });
        return false;
      } finally {
        waiting.current = waiting.current.filter((item) => item !== patch);
        show();
      }
    });
    writes = result;
    return result;
  }

  /** For a change the server has already made, such as a deleted row. */
  function patchSaved(change: (data: Data) => Data) {
    if (saved.current) saved.current = change(saved.current);
    show();
  }

  return { data, failed, retry, choose, patchSaved };
}
