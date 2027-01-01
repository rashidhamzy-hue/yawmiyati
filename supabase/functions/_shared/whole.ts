/** The text without half a character: a limit that cuts an emoji in two leaves a sign that is no text. The order site and the database refuse everything that
 *  holds one, every time it is sent again (session K, 1 Jan 2027). With the flag u only such halves match, never a whole emoji. */
export const whole = (s: string): string => s.replace(/[\ud800-\udfff]/gu, "");
