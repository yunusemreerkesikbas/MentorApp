import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Alert, AppState } from "react-native";
import { usePreventRemove } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import type { NotebookPageDto } from "@mentor/types";
import { notebookPageDocSchema } from "@mentor/validation";
import { putPage } from "../../lib/notebook-api.js";
import { createPageSaver } from "../../lib/notebook-saver.js";
import { useTranslations } from "../../providers/i18n-provider.js";

export const pageKey = (bookId: string | undefined, page: number) => ["notebook", bookId, "page", page];
/** Leaving waits this long for a slow save before it asks. */
const PATIENCE_MS = 4_000;

/**
 * The saver of one open notebook, tied to the app around it: what is drawn is saved when the app
 * goes to the background and before the notebook closes, and the contents, the book and the desk
 * hear of it. Only a page the server did not take asks whether to leave without it.
 */
export function usePageSaver(bookId: string | undefined) {
  const client = useQueryClient();
  const t = useTranslations("notebooks");
  const [saver] = useState(() => createPageSaver<NotebookPageDto>({
    put: (page, doc) => putPage(page, notebookPageDocSchema.parse(doc), bookId),
    onSaved: (page, answer) => {
      const key = pageKey(bookId, page);
      // A read that set off before this save would bring the older page back.
      void client.cancelQueries({ queryKey: key }).then(() => client.setQueryData(key, answer));
      for (const queryKey of [["notebook", "contents", bookId], ["notebook", "book", bookId], ["notebook", "desk"]]) void client.invalidateQueries({ queryKey });
    },
  }));
  const status = useSyncExternalStore(saver.subscribe, saver.snapshot);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => { if (state !== "active") void saver.flush(); });
    return () => subscription.remove();
  }, [saver]);

  const leaving = useRef(false);
  usePreventRemove(status !== "saved", ({ repeat }) => {
    if (leaving.current) return;
    leaving.current = true;
    void Promise.race([saver.flush(), new Promise<false>(resolve => setTimeout(resolve, PATIENCE_MS, false))]).then(saved => {
      leaving.current = false;
      if (saved) return repeat();
      Alert.alert(t("pending"), undefined, [
        { text: t("stay"), style: "cancel" },
        { text: t("discard"), style: "destructive", onPress: () => { saver.discard(); repeat(); } },
      ]);
    });
  });
  return { saver, status };
}
export type PageSaver = ReturnType<typeof usePageSaver>;
