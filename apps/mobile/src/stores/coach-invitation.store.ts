import { create } from "zustand";

// An invitation belongs to this sign-in/onboarding journey, like the web's tab-scoped handoff.
export const useCoachInvitationStore = create<{ code: string | null }>(() => ({ code: null }));
