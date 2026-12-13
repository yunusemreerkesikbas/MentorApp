import { useState } from "react";
import { ApiClientError } from "@mentor/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { joinZone, leaveZone } from "../../lib/forum-api.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useToast } from "../../providers/toast-provider.js";

/** Joining (or asking to join) and leaving a room. Leaving also takes back a waiting request. */
export function useRoomMembership(zone: { id: string } | null) {
  const queryClient = useQueryClient();
  const t = useTranslations("community");
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function run(call: (zoneId: string) => Promise<unknown>) {
    if (!zone || busy) return;
    setBusy(true);
    haptics.selection();
    try {
      await call(zone.id);
      await queryClient.invalidateQueries({ queryKey: ["forum"] });
    } catch (error) {
      toast.show(error instanceof ApiClientError ? error.message : t("error_title"));
    } finally {
      setBusy(false);
    }
  }

  return { busy, join: () => run(joinZone), leave: () => run(leaveZone) };
}
