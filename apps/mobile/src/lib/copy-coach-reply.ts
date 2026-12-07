export async function copyCoachReply(
  text: string,
  writeClipboard: (text: string) => Promise<boolean>,
): Promise<boolean> {
  if (!text.trim()) return false;
  try {
    return await writeClipboard(text);
  } catch {
    return false;
  }
}
