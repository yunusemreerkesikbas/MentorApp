import { useEffect, useRef, useState } from "react";
import { createImageItem } from "@mentor/core/board-document";
import { templateSlots, type BoardTemplateId } from "@mentor/core/board-templates";
import type { VisionBoardDoc, VisionBoardItem } from "@mentor/types";
import { boardErrorKey } from "../../../lib/vision-board-view.js";
import { pickDevicePhoto } from "../../../lib/device-photo.js";
import { newRequestId } from "../../../lib/request-id.js";
import { uploadPicture } from "../../../lib/vision-board-api.js";
import { useTranslations } from "../../../providers/i18n-provider.js";

/**
 * Pick, upload and place one photo at a time. The upload takes a while, so the item is built
 * from the board as it is when the upload ends, not when it started (the template's next slot).
 */
export function useBoardPhoto({ doc, template, insert, onUploading, onPlaced }: {
  doc: VisionBoardDoc;
  template: BoardTemplateId | null;
  insert: (item: VisionBoardItem) => boolean;
  onUploading: (busy: boolean) => void;
  onPlaced: () => void;
}) {
  const t = useTranslations("visionBoard");
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const running = useRef(false);
  const latest = useRef({ doc, template, insert });
  useEffect(() => { latest.current = { doc, template, insert }; }, [doc, template, insert]);

  async function pick(source: "camera" | "gallery") {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    onUploading(true);
    setIssue("");
    try {
      const file = await pickDevicePhoto(source);
      if (!file) return;
      const storageKey = await uploadPicture(file, "board");
      const now = latest.current;
      const slot = now.template && templateSlots(now.template)[now.doc.items.filter(i => i.kind === "image").length];
      const ratio = file.width > 0 && file.height > 0
        ? Math.max(0.12, Math.min(12, file.width / file.height))
        : undefined;
      const item = { ...createImageItem(newRequestId(), storageKey, now.doc.items, ratio), ...slot, url: file.uri };
      if (now.insert(item)) onPlaced();
      else setIssue(t("limit"));
    } catch (err) {
      setIssue(t(boardErrorKey(err)));
    } finally {
      running.current = false;
      setBusy(false);
      onUploading(false);
    }
  }

  return { busy, issue, pick };
}
