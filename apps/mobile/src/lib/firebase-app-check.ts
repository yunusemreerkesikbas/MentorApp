import { getApp } from "@react-native-firebase/app";
import {
  getLimitedUseToken,
  initializeAppCheck,
  ReactNativeFirebaseAppCheckProvider,
} from "@react-native-firebase/app-check";

let instance: ReturnType<typeof initializeAppCheck> | undefined;

export async function freshAppCheckToken(): Promise<string> {
  if (!instance) {
    const provider = new ReactNativeFirebaseAppCheckProvider();
    provider.configure({ apple: { provider: "appAttest" }, android: { provider: "playIntegrity" } });
    instance = initializeAppCheck(getApp(), { provider, isTokenAutoRefreshEnabled: false });
  }
  return (await getLimitedUseToken(instance)).token;
}
