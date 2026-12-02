/** Native mobile push delivery (Expo Push Service wrapping FCM/APNs). */
export const MOBILE_PUSH_PORT = Symbol("MOBILE_PUSH_PORT");

/** Thrown when Expo Push reports an invalid or unregistered device token (`DeviceNotRegistered`). */
export class InvalidMobilePushTokenError extends Error {
  constructor(message = "Invalid or unregistered mobile push token") {
    super(message);
    this.name = "InvalidMobilePushTokenError";
  }
}

/** Expo's later word on one ticket. `error` is Expo's code, e.g. `DeviceNotRegistered`. */
export interface MobilePushReceipt {
  status: "ok" | "error";
  error?: string;
  message?: string;
}

export interface MobilePushPort {
  /**
   * Hands the push to Expo. The ticket id names the receipt that says, minutes later, whether
   * Apple or Google took it: an uninstalled app often shows up only there.
   */
  send(input: {
    token: string;
    title: string;
    body: string;
    url?: string;
  }): Promise<{ ticketId: string | null }>;
  /** Receipts by ticket id. A missing id is not ready yet, or older than Expo keeps (about a day). */
  getReceipts(ticketIds: string[]): Promise<Map<string, MobilePushReceipt>>;
}
