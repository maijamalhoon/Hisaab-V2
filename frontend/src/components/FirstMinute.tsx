export interface First {
  name: string;
  rupees: string;
  way: 'out' | 'in';
}
/** A new user’s first minute: one question, answered on the seesaw while it is being typed. */
export function FirstMinute({
  first,
  onChange,
  onDone,
  onSkip,
}: {
  first: First;
  onChange: (next: First) => void;
  onDone: () => void;
  onSkip: () => void;
}) {
  const ready = first.name.trim() && Number(first.rupees) > 0;
  return (
    <form
      className="first"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onDone();
      }}
    >
      <div className="first-way" role="group" aria-label="Lena ya dena">
        {(
          [
            ['out', 'Lena hai'],
            ['in', 'Dena hai'],
          ] as const
        ).map(([way, label]) => (
          <button
            key={way}
            type="button"
            aria-pressed={first.way === way}
            onClick={() => onChange({ ...first, way })}
          >
            {label}
          </button>
        ))}
      </div>
      <h2>{first.way === 'out' ? 'Kis se paisa lena hai?' : 'Kis ko paisa dena hai?'}</h2>
      <div className="first-row">
        <label>
          <span>Naam</span>
          <input
            value={first.name}
            maxLength={40}
            autoComplete="off"
            placeholder="Ali"
            onChange={(e) => onChange({ ...first, name: e.target.value })}
          />
        </label>
        <label>
          <span>Rupay</span>
          <input
            value={first.rupees}
            inputMode="numeric"
            autoComplete="off"
            placeholder="5000"
            onChange={(e) =>
              onChange({ ...first, rupees: e.target.value.replace(/\D/g, '').slice(0, 8) })
            }
          />
        </label>
      </div>
      <button className="first-go" disabled={!ready}>
        Jhoole par bithao
      </button>
      <button type="button" className="first-skip" onClick={onSkip}>
        Abhi sirf kharcha likhna hai
      </button>
    </form>
  );
}
