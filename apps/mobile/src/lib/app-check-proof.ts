/** Room for a first App Attest key on a slow network; past this the request goes out without a proof. */
const PROOF_TIMEOUT_MS = 10_000;

/**
 * A fresh App Check proof, or null when the phone cannot give one in time: no Google Play services, a
 * used-up quota, Firebase unreachable. The request still goes out and the API decides, so setting the API
 * back to `rate_limit_only` lets everyone sign in again without an app update.
 */
export async function proofOrNull(
  getProof: () => Promise<string>,
  report: (error: unknown) => void,
  timeoutMs = PROOF_TIMEOUT_MS,
): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("App Check proof timed out")), timeoutMs);
  });
  try {
    return await Promise.race([getProof(), timeout]);
  } catch (error) {
    report(error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
