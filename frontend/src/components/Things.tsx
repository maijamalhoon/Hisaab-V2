/** The places a note can go that are not people. They have faces too, so the whole row reads as one cast. */
const ink = '#1B1235';
function Eyes({ y }: { y: number }) {
  return (
    <>
      <circle cx="38" cy={y} r="4.5" fill={ink} />
      <circle cx="62" cy={y} r="4.5" fill={ink} />
      <path
        d={`M42 ${y + 11}q8 7 16 0`}
        fill="none"
        stroke={ink}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </>
  );
}
export function Thing({
  name,
  size = 52,
}: {
  name: 'kharcha' | 'gullak' | 'kamai' | 'baanto' | 'main';
  size?: number;
}) {
  return (
    <svg className="thing" viewBox="-2 -2 104 100" width={size} height={size} aria-hidden="true">
      {name === 'baanto' ? (
        <>
          <path d="M6 24Q50-6 94 24L55 94q-5 7-10 0z" fill="#FFD04A" />
          <path
            d="M7 24Q50-5 93 24"
            fill="none"
            stroke="#D9813A"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <circle cx="29" cy="31" r="6" fill="#E5483B" />
          <circle cx="71" cy="31" r="6" fill="#E5483B" />
          <circle cx="50" cy="76" r="5" fill="#E5483B" />
          <Eyes y={46} />
        </>
      ) : name === 'main' ? (
        <>
          <circle cx="50" cy="48" r="45" fill="#FFF6DA" stroke="#17130B" strokeWidth="5" />
          <Eyes y={44} />
        </>
      ) : name === 'kharcha' ? (
        <>
          <path
            d="M34 34V22a16 16 0 0 1 32 0v12"
            fill="none"
            stroke="#FFC8A0"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path d="M14 30h72l8 58a7 7 0 0 1-7 8H13a7 7 0 0 1-7-8z" fill="#FF8A3D" />
          <Eyes y={56} />
        </>
      ) : name === 'gullak' ? (
        <>
          <path
            d="M36 12h28v10c20 6 32 20 32 38 0 24-20 36-46 36S4 84 4 60c0-18 12-32 32-38z"
            fill="#C98257"
          />
          <path
            d="M12 42q38 13 76 0"
            fill="none"
            stroke="#F2C9A5"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path d="M39 16h22" stroke={ink} strokeWidth="5" strokeLinecap="round" />
          <Eyes y={64} />
        </>
      ) : (
        <>
          <rect x="5" y="22" width="90" height="74" rx="12" fill="#0FBFA8" />
          <path
            d="M8 27 50 56 92 27"
            fill="none"
            stroke="#8FE8DB"
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <Eyes y={68} />
        </>
      )}
    </svg>
  );
}
const colors: Record<number, string> = { 100: 'owe', 500: 'get', 1000: 'sky', 5000: 'mango' };
export const noteColor = (rupees: number) => colors[rupees] || '';
/** A bank note with a face. Without an amount it is the blank one you write on. */
export function Paper({ rupees }: { rupees?: number }) {
  const text = rupees ? rupees.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : 'Likho';
  return (
    <span
      className="paper"
      style={{
        background: rupees && noteColor(rupees) ? `var(--${noteColor(rupees)})` : '#fff',
        fontSize: text.length > 7 ? 13 : text.length > 5 ? 15 : text.length > 3 ? 17 : 20,
      }}
    >
      <b>{text}</b>
      <svg viewBox="0 0 40 30" width="36" height="27" aria-hidden="true">
        {rupees ? (
          <>
            <circle cx="11" cy="9" r="2.8" fill={ink} />
            <circle cx="29" cy="9" r="2.8" fill={ink} />
            <path
              d="M11 17q9 9 18 0"
              fill="none"
              stroke={ink}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        ) : (
          <path
            d="M11 25h5L31 10l-5-5L11 20z"
            fill="none"
            stroke={ink}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </span>
  );
}
