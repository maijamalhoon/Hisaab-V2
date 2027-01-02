/** The server and the backup checker answer in English. These are the same answers, said the way the app talks. */
const said: [RegExp, string][] = [
  [/incorrect email|invalid login/i, 'Email ya password ghalat hai.'],
  [/password didn.t match/i, 'Password ghalat hai. Account waisa hi hai.'],
  [/already (registered|exists|in use)/i, 'Is email ka account pehle se hai. Sign in karo.'],
  [/type DELETE to confirm/, 'Apna password likho, aur neeche DELETE likho.'],
  [/password with at least 8/i, 'Sahi email likho, aur password kam az kam 8 harf ka ho.'],
  [/valid email/i, 'Sahi email likho.'],
  [/too many|rate limit/i, 'Bohat dafa koshish ho gayi. Thori der baad aana.'],
  [/too large/i, 'Hisaab cloud ke liye bohat bara hai. Backup download kar lo.'],
  [
    /expired|active session|sign in (again|before|to) /i,
    'Sign in purana ho gaya. Dobara sign in karo.',
  ],
  [
    /unavailable|not available|could not be revoked|could not finish/i,
    'Cloud abhi jawab nahi de raha. Thori der baad koshish karo.',
  ],
  [/not valid JSON/, 'Yeh file nahi khuli. Asli file waisi hi mehfooz hai.'],
  [/not a Hisaab backup/, 'Yeh Hisaab ka backup nahi hai.'],
  [/unsupported backup version/, 'Yeh backup Hisaab ke kisi aur version ka hai.'],
  [/two different existing accounts/, 'Do alag jebein chuno.'],
  [
    /must be |is not a valid date|invalid|duplicate record|missing (account|person)|empty name|unknown (kind|category)/,
    'Is copy mein koi ghalti hai. Asli copy waisi hi mehfooz hai.',
  ],
];
export const sayIt = (message: string): string =>
  said.find(([pattern]) => pattern.test(message))?.[1] || message;
