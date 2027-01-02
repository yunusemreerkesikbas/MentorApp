import { getApp } from "@react-native-firebase/app";
import {
  getLimitedUseToken,
  initializeAppCheck,
  ReactNativeFirebaseAppCheckProvider,
} from "@react-native-firebase/app-check";
import { proofOrNull } from "./app-check-proof.js";
import { reportHandledError } from "./crash-reporting.js";

let instance: ReturnType<typeof initializeAppCheck> | undefined;

async function requestProof(): Promise<string> {
  if (!instance) {
    const provider = new ReactNativeFirebaseAppCheckProvider();
    provider.configure({ apple: { provider: "appAttest" }, android: { provider: "playIntegrity" } });
    instance = initializeAppCheck(getApp(), { provider, isTokenAutoRefreshEnabled: false });
  }
  return (await getLimitedUseToken(instance)).token;
}

export function freshAppCheckToken(): Promise<string | null> {
  return proofOrNull(requestProof, reportHandledError);
}
