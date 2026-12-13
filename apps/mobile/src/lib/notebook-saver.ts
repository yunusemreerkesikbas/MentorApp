import type { NotebookPageDoc } from "@mentor/types";

export type SaveStatus = "saved" | "saving" | "error";

const AUTOSAVE_MS = 900;

/**
 * Saves the pages of one open notebook. It outlives the page on screen: turning the leaf, closing
 * the notebook or leaving the app mid-edit never drops a line. It keeps a page's newest copy until
 * the server has taken exactly that one, and saves one page at a time so answers cannot overtake.
 */
export function createPageSaver<Answer>({ put, onSaved, delayMs = AUTOSAVE_MS }: {
  put: (page: number, doc: NotebookPageDoc) => Promise<Answer>;
  onSaved: (page: number, answer: Answer) => void;
  delayMs?: number;
}) {
  const unsaved = new Map<number, { doc: NotebookPageDoc; refused: boolean }>();
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  const tell = () => listeners.forEach(listener => listener());
  const snapshot = (): SaveStatus =>
    [...unsaved.values()].some(copy => copy.refused) ? "error" : unsaved.size > 0 ? "saving" : "saved";

  async function saveAll() {
    for (const [page, sent] of [...unsaved]) {
      if (sent.refused || unsaved.get(page) !== sent) continue;
      try {
        const answer = await put(page, sent.doc);
        // Edited while the answer was on its way: the newer copy has its own save coming.
        if (unsaved.get(page) === sent) unsaved.delete(page);
        onSaved(page, answer);
      } catch {
        sent.refused = true;
      }
      tell();
    }
    // A page edited meanwhile has its own save coming; only a refused one is a reason to say no.
    return snapshot() !== "error";
  }

  /** Saves everything now. False when a page could not be saved. */
  function flush(): Promise<boolean> {
    clearTimeout(timer);
    const run = queue.then(saveAll);
    queue = run;
    return run;
  }

  return {
    /** What to show for a page: the copy not saved yet, or else the server's. */
    open: (page: number, server: NotebookPageDoc) => unsaved.get(page)?.doc ?? server,
    change(page: number, doc: NotebookPageDoc) {
      unsaved.set(page, { doc, refused: false });
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), delayMs);
      tell();
    },
    flush,
    /** Like `flush`, with the refused pages too. */
    retry() {
      for (const [page, copy] of unsaved) if (copy.refused) unsaved.set(page, { doc: copy.doc, refused: false });
      tell();
      return flush();
    },
    discard() {
      clearTimeout(timer);
      unsaved.clear();
      tell();
    },
    snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
