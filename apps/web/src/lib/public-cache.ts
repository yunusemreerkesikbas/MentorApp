/**
 * How long public pages reuse an API answer. Each refresh wakes the database for at least 5 minutes, so
 * a new or corrected article can take this long to appear; restarting the web service shows it at once.
 */
export const PUBLIC_REVALIDATE_SECONDS = 21_600;
