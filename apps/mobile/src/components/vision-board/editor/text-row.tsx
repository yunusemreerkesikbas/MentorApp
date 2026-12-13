import { useEffect, useRef } from "react";
import { Keyboard, TextInput, View } from "react-native";
import type { VisionBoardTextItem } from "@mentor/types";
import { finishTextEdit, type TextEditAction } from "../../../lib/board-editor.js";
import { fontFamilyFor } from "../../../lib/fonts.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { Button } from "../../ui/index.js";

/** One open text edit. `fresh`: the Metin tab just added it, so that add is its undo step. */
export type TextSession = { id: string; original: string; value: string; fresh: boolean; checkpointed: boolean };

/**
 * The board is patched live (transient) while typing and the edit closes as one undo step.
 * The session state lives in the screen, because autosave has to wait while it is open.
 */
export function useTextEdit(session: TextSession | null, setSession: (next: TextSession | null) => void,
  dispatch: (action: TextEditAction) => void) {
  const closed = useRef<TextSession | null>(null);

  function open(item: VisionBoardTextItem, fresh = false) {
    dispatch({ type: "select", id: item.id });
    setSession({ id: item.id, original: item.text, value: item.text, fresh, checkpointed: fresh });
  }

  function change(value: string) {
    if (!session) return;
    // Checkpoint on the first keystroke, not on open: an edit that changes nothing leaves no undo step.
    if (!session.checkpointed) dispatch({ type: "checkpoint" });
    dispatch({ type: "patch", id: session.id, patch: { text: value }, transient: true });
    setSession({ ...session, value, checkpointed: true });
  }

  function close() {
    // Callers holding the last render's `close` (a tap, then a drag, in one tick) must not finish it twice.
    if (!session || closed.current === session) return;
    closed.current = session;
    setSession(null);
    Keyboard.dismiss();
    const action = finishTextEdit(session.id, session.value, session.original);
    if (action?.type !== "remove") {
      if (action) dispatch(action);
      return;
    }
    // Emptied: put the words back before leaving, so no history step keeps an empty text the
    // schema would refuse. Undo returns to the checkpoint (or to before the Metin tab's add);
    // an existing text is then removed as one step of its own.
    dispatch({ type: "patch", id: session.id, patch: { text: session.original }, transient: true });
    dispatch({ type: "undo" });
    if (!session.fresh) dispatch(action);
  }

  // Closing the keyboard (Android back, the iOS hide key) ends the edit too.
  useEffect(() => {
    if (!session) return;
    const subscription = Keyboard.addListener("keyboardDidHide", close);
    return () => subscription.remove();
  });

  return { open, change, close };
}

/** The input bar that rides on the keyboard while a text is edited; the board stays in view above it. */
export function TextRow({ label, value, selectAll, onChange, onDone }: {
  /** What is being written, when it is not a text of the collage. */
  label?: string;
  value: string;
  /** The Metin tab's placeholder words: typing replaces them. */
  selectAll: boolean;
  onChange: (value: string) => void;
  onDone: () => void;
}) {
  const t = useTranslations("visionBoard");
  const { palette, radii, space } = useThemeTokens();
  return <View style={{
    flexDirection: "row", alignItems: "flex-end", gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm,
    backgroundColor: palette.surface, borderTopWidth: 1, borderTopColor: palette.border,
  }}>
    <TextInput autoFocus value={value} onChangeText={onChange} selectTextOnFocus={selectAll} maxLength={280} multiline
      accessibilityLabel={label ?? t("textField")} placeholder={label ?? t("textField")} placeholderTextColor={palette.muted}
      style={{
        flex: 1, minHeight: 44, maxHeight: 120, paddingHorizontal: space.md, paddingVertical: space.sm,
        fontSize: 16, fontFamily: fontFamilyFor("400"), color: palette.main, backgroundColor: palette.bg,
        borderWidth: 1.5, borderColor: palette.ctaPlayBg, borderRadius: radii.inner,
      }} />
    <Button label={t("done")} onPress={onDone} />
  </View>;
}
