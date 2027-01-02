/* Only for the preview of three looks. This branch is never merged. */
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useFinance } from '../data/context';

export type Look = 'note' | 'mela' | 'raat';
const looks: [Look, string][] = [
  ['note', 'Note'],
  ['mela', 'Mela'],
  ['raat', 'Raat'],
];
const KEY = 'hisaab-look';
const svg = (w: number, h: number, body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`,
  )}")`;
const round = (n: number) => Math.round(n * 10) / 10;

/** The fine turned rosette that every bank note carries. */
function rosette(size: number, color: string) {
  const c = size / 2,
    ring = (r: number, wave: number, petals: number, turn: number) =>
      Array.from({ length: 181 }, (_, i) => {
        const a = (i / 180) * Math.PI * 2,
          d = r + wave * Math.sin(petals * a + turn);
        return `${i ? 'L' : 'M'}${round(c + d * Math.cos(a))} ${round(c + d * Math.sin(a))}`;
      }).join('') + 'Z';
  const lines = Array.from({ length: 9 }, (_, i) => [
    ring(c * 0.76, c * 0.2, 12, (i / 9) * Math.PI * 2),
    ring(c * 0.38, c * 0.14, 8, (i / 9) * Math.PI * 2),
  ]).flat();
  return svg(size, size, `<path d="${lines.join('')}" fill="none" stroke="${color}"/>`);
}
function waves(color: string) {
  const w = 120,
    h = 60,
    line = (y: number) =>
      Array.from(
        { length: 25 },
        (_, i) =>
          `${i ? 'L' : 'M'}${i * 5} ${round(y + 7 * Math.sin((i / 24) * Math.PI * 2 + y / 9.55))}`,
      ).join('');
  return svg(
    w,
    h,
    `<path d="${Array.from({ length: 10 }, (_, i) => line(i * 6 + 3)).join('')}" fill="none" stroke="${color}" stroke-width=".8"/>`,
  );
}
const flags = ['#E5383B', '#12A87B', '#2383E2', '#FFFFFF'];
const bunting = svg(
  192,
  46,
  `<path d="M0 4Q96 26 192 4" fill="none" stroke="#17130B" stroke-width="2"/>` +
    flags
      .map((f, i) => {
        const x = 10 + i * 48,
          y = (at: number) => 4 + 44 * (at / 192) * (1 - at / 192);
        return `<path d="M${x} ${round(y(x))}L${x + 28} ${round(y(x + 28))}L${x + 15} ${round(y(x + 14) + 24)}Z" fill="${f}"/>`;
      })
      .join(''),
);
const lights = svg(
  200,
  40,
  `<path d="M0 3Q100 34 200 3" fill="none" stroke="#4A5868" stroke-width="1.5"/>` +
    ['#FFB020', '#FF6B5E', '#35D08A', '#4DA3FF', '#FFB020']
      .map((f, i) => {
        const x = 20 + i * 40,
          y = 3 + 62 * (x / 200) * (1 - x / 200);
        return `<path d="M${x} ${round(y)}v4" stroke="#4A5868" stroke-width="3"/><ellipse cx="${x}" cy="${round(y + 9)}" rx="4" ry="5.5" fill="${f}"/>`;
      })
      .join(''),
);
/** Rooftops with a water tank, a dish and a washing line. */
const roofs = svg(
  400,
  90,
  `<path d="M0 90V52h46V40h34v12h22v-8h60v22h48V34h12V18h40v16h10v22h52V44h76v46Z" fill="#101823"/>` +
    `<path d="M128 44V20m-9 4h18m-15 6h12M352 44V26m0 2h34v16" stroke="#101823" stroke-width="2.5" fill="none"/>` +
    `<path d="M358 29h7v10h-7zM370 29h9v8h-9z" fill="#22303F"/>` +
    `<path d="M14 62h8v9h-8zM60 54h8v9h-8zM118 56h8v9h-8zM142 56h8v9h-8zM226 60h8v9h-8zM300 56h8v9h-8zM336 58h8v9h-8z" fill="#FFB020" opacity=".75"/>`,
);
const art = `:root[data-look]{--rosette:${rosette(300, '#0B6B4A')};--waves:${waves('#0B6B4A')};--bunting:${bunting};--lights:${lights};--roofs:${roofs}}`;

export function Looks() {
  const finance = useFinance(),
    { pathname } = useLocation();
  const [look, setLook] = useState<Look>(() => (localStorage.getItem(KEY) as Look) || 'note');
  useEffect(() => {
    if (sessionStorage.getItem(KEY) !== 'naya') finance.startDemo();
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.look = look;
    root.toggleAttribute('data-home', pathname === '/app');
    const theme = look === 'raat' ? 'dark' : 'light';
    if (root.dataset.theme !== theme) root.dataset.theme = theme;
  });
  const choose = (next: Look) => {
    localStorage.setItem(KEY, next);
    setLook(next);
  };
  const fresh = () => {
    localStorage.clear();
    localStorage.setItem(KEY, look);
    sessionStorage.setItem(KEY, 'naya');
    location.hash = '#/app';
    location.reload();
  };
  const full = () => {
    sessionStorage.removeItem(KEY);
    if (!finance.demo) finance.startDemo();
    location.hash = '#/app';
  };
  return (
    <div className="looks" role="group" aria-label="Namoone">
      <style>{art}</style>
      <span>
        {looks.map(([id, label], i) => (
          <button key={id} aria-pressed={look === id} onClick={() => choose(id)}>
            {i + 1} {label}
          </button>
        ))}
      </span>
      <span>
        <button aria-pressed={finance.demo} onClick={full}>
          Bhara hua
        </button>
        <button aria-pressed={!finance.demo} onClick={fresh}>
          Naya user
        </button>
      </span>
    </div>
  );
}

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
