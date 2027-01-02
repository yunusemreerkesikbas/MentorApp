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
 * a failed one goes back to what the server last had without undoing a later tap.
 *
 * `load` has to keep its identity between renders.
 */
export function useSavedChoices<Data, Patch>({
  load,
  save,
  apply,
  revert,
}: {
  load: () => Promise<Data>;
  save: (patch: Patch) => Promise<unknown>;
  apply: (data: Data, patch: Patch) => Data;
  revert: (data: Data, patch: Patch, saved: Data) => Data;
}) {
  const t = useTranslations("coach_chat.calibration");
  const toast = useMentorToast();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const saved = useRef<Data | null>(null);
  const waiting = useRef(0);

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

  /** Resolves to whether the server took it. */
  function choose(patch: Patch): Promise<boolean> {
    setData((now) => now && apply(now, patch));
    waiting.current += 1;
    const result = writes.then(async () => {
      try {
        await save(patch);
        if (saved.current) saved.current = apply(saved.current, patch);
        return true;
      } catch {
        const before = saved.current;
        setData((now) => now && before && revert(now, patch, before));
        toast.error({ title: t("error") });
        return false;
      } finally {
        waiting.current -= 1;
        if (waiting.current === 0) setData(saved.current);
      }
    });
    writes = result;
    return result;
  }

  /** For a change the server has already made, such as a deleted row. */
  function patchSaved(change: (data: Data) => Data) {
    if (saved.current) saved.current = change(saved.current);
    setData((now) => now && change(now));
  }

  return { data, failed, retry, choose, patchSaved };
}
