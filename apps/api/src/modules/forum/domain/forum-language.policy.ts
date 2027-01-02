/**
 * Swear words the community turns back (App Store guideline 1.2). Only terms that never show up in
 * ordinary study talk: "sikici" is "sıkıcı" typed without Turkish letters and "(aq)" is chemistry,
 * so neither is here, nor is the "kahpe" of the novel Vurun Kahpeye. A trailing "*" also takes the
 * suffixes Turkish adds; it is left out where a real word starts the same way (cunta, Slutsky,
 * Puştun, niggardly). Pictures and disguised spellings are left to member reports.
 * ponytail: a list in code; move it to the config registry once moderators edit it themselves.
 */
const BLOCKED_TERMS = [
  "amcık*", "amcığ*", "amcik*", "amına*", "amını*", "amina kod*", "amina koy*", "aminako*", "amk", "amkk*",
  "dalyarak*", "gavat*",
  "göt", "götü", "götüm", "götün", "götüne", "götünü", "götlek*", "götoş*", "götveren*",
  "ibne", "ibneler*", "ibnelik*", "ibnesi*", "kaltak*", "orosbu*", "orospu*", "pezevenk*", "piç*",
  "puşt", "puştlar*", "puştluk*",
  "sikece*", "siker*", "sikey*", "sikicem*", "sikik*", "sikiş*", "sikiyim*", "siktiğ*", "siktir*",
  "sürtük*", "şerefsiz*", "taşak*", "taşşak*", "yarak*", "yarağ*", "yarrak*", "yarrağ*", "yavşak*",
  "asshole*", "bitch*", "bullshit*", "cunt", "cunts", "dickhead*", "faggot*", "fuck*", "motherfuck*",
  "nigga", "niggas", "niggaz", "nigger*", "pussy", "shit", "shits", "shitty", "slut", "sluts", "slutty", "whore*",
];

/** In capitals these are also everyday words ("SIKIM" is "sıkım"), so only Turkish lowercase reads them. */
const TURKISH_CASE_ONLY = ["sikim*", "siktim", "siktin"];

const WORD_CHARACTER = "[\\p{L}\\p{N}]";

function matcher(terms: string[]): RegExp {
  const patterns = terms.map((term) =>
    term.endsWith("*") ? term.slice(0, -1) : `${term}(?!${WORD_CHARACTER})`,
  );
  return new RegExp(`(?<!${WORD_CHARACTER})(?:${patterns.join("|")})`, "u");
}

const IN_TURKISH_CASE = matcher([...BLOCKED_TERMS, ...TURKISH_CASE_ONLY]);
const IN_PLAIN_CASE = matcher(BLOCKED_TERMS.filter((term) => /^[a-z *]+$/.test(term)));

/**
 * Turkish lowercasing turns "SHIT" into "shıt", so terms without Turkish letters are also tried in
 * plain lowercase. The others are not: "SIKIŞIK" would read as a swear word there.
 */
export function hasBlockedLanguage(text: string): boolean {
  return (
    IN_TURKISH_CASE.test(text.toLocaleLowerCase("tr-TR")) || IN_PLAIN_CASE.test(text.toLowerCase())
  );
}
