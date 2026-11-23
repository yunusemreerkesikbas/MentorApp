import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@mentor/api-client";
import type { PreferenceSimulationDto } from "@mentor/types";
import { putPreferenceSimulationSchema } from "@mentor/validation";
import {
  fetchPreferenceDraft, refreshPreferenceDraft, savePreferenceDraft,
} from "../../lib/preference-api.js";
import {
  preferenceDraftFromServer, preferenceSaveInput, type PreferenceDraft,
} from "../../lib/preference-view.js";

const AUTOSAVE_DELAY_MS = 700;

type PendingDraft = { base: PreferenceSimulationDto; value: PreferenceDraft };
type DraftFailure = { action: "save" | "refresh" | "reload"; cause: unknown };

export const preferenceDraftKey = (userId: string) => ["preference-simulation", userId] as const;

export function usePreferenceDraft(userId: string, server: PreferenceSimulationDto) {
  const query = useQueryClient();
  const [pending, setPending] = useState<PendingDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<DraftFailure | null>(null);
  const [removedCodes, setRemovedCodes] = useState<string[]>();
  const inFlight = useRef(false);
  const baseline = pending?.base ?? server;
  const fromServer = useMemo(() => preferenceDraftFromServer(server), [server]);
  const value = pending?.value ?? fromServer;
  const input = pending ? putPreferenceSimulationSchema.safeParse(preferenceSaveInput(pending.base, pending.value)) : null;
  const invalid = input?.success === false;
  const dirty = pending !== null;
  const needsReload = failure?.action === "reload" || (failure?.cause instanceof ApiClientError &&
    (failure.cause.body.code === "SCENARIO_REVISION_CONFLICT" || failure.cause.body.code === "COACHING_PREFERENCE_DATASET_STALE"));

  const edit = useCallback((change: (previous: PreferenceDraft) => PreferenceDraft) => {
    if (inFlight.current || baseline.stale || needsReload) return;
    setFailure(null);
    setPending((previous) => {
      const base = previous?.base ?? server;
      const current = previous?.value ?? fromServer;
      const next = change(current);
      return next === current ? previous : { base, value: next };
    });
  }, [baseline.stale, fromServer, needsReload, server]);

  const publish = useCallback(async (fresh: PreferenceSimulationDto) => {
    const queryKey = preferenceDraftKey(userId);
    await query.cancelQueries({ queryKey });
    query.setQueryData(queryKey, fresh);
    setPending(null);
  }, [query, userId]);

  const save = useCallback(async () => {
    if (!pending || inFlight.current || needsReload) return;
    const parsed = putPreferenceSimulationSchema.safeParse(preferenceSaveInput(pending.base, pending.value));
    if (!parsed.success) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    setRemovedCodes(undefined);
    try {
      await publish(await savePreferenceDraft(parsed.data));
    } catch (cause) {
      setFailure({ action: "save", cause });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [pending, needsReload, publish]);

  useEffect(() => {
    if (!dirty || invalid || busy || failure) return;
    const timer = setTimeout(() => void save(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dirty, invalid, busy, failure, save]);

  async function refresh() {
    const revision = server.scenario?.revision;
    if (pending || inFlight.current || !server.stale || revision === undefined) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    try {
      const fresh = await refreshPreferenceDraft(revision);
      await publish(fresh);
      setRemovedCodes(fresh.removedProgramCodes);
    } catch (cause) {
      setFailure({ action: "refresh", cause });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function reload() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await publish(await fetchPreferenceDraft());
      setFailure(null);
      setRemovedCodes(undefined);
    } catch (cause) {
      setFailure({ action: "reload", cause });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function discard() {
    if (inFlight.current) return false;
    setPending(null);
    setFailure(null);
    return true;
  }

  return { value, baseline, edit, busy, dirty, invalid, needsReload, failure, removedCodes, save, refresh, reload, discard };
}
