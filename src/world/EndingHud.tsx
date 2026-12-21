/** The card at the end: what the visitor reached beside the real results, to keep, and a way to write. */
import { SIGNATURE } from '@/components/ui/signature';
import { profile } from '@/data/site';
import { MISS, TEST, TEST_POINTS } from '@/lib/cutoff';
import { COLORS } from './config';
import { keepPlaying, skipToCard, useEnding } from './ending';
import { Panel } from './Panel';
import type { Results } from './save';
import { useGame } from './store';
import type { WorldProject } from './types';

interface Row {
  what: string;
  you: string;
  real: string;
}

const number = (n: number) => n.toLocaleString('en-US');

function rowsFor(results: Results, projects: WorldProject[]): Row[] {
  const { robots, tables, products } = results;
  const metric = (id: string) => projects.find((p) => p.id === id)?.metric.value ?? '';
  return [
    {
      what: 'Race the delivery robot',
      you: robots ? `${robots.won} of ${robots.rounds} rounds won` : 'not played',
      real: `${metric('factory-fleet')} success in validation`,
    },
    {
      what: 'Who gets the call?',
      you: tables ? `${number(TEST.high * MISS - tables.cost)} points` : 'not played',
      real: `the model makes ${number(TEST_POINTS)}`,
    },
    {
      what: 'Break my booking',
      you: products ? `${products.broke} copies of one request` : 'not played',
      real: 'OfficeOurs keeps only one',
    },
  ];
}

export function EndingHud({ projects }: { projects: WorldProject[] }) {
  const stage = useEnding((s) => s.stage);
  const results = useGame((s) => s.results);
  if (stage === 'rise')
    return (
      <button type="button" className="hud__btn ending__skip" onClick={skipToCard}>
        Skip
      </button>
    );
  if (stage !== 'card') return null;
  const rows = rowsFor(results, projects);
  return (
    <div className="ending">
      <Panel kicker="the sheet is finished" title="You built the whole drawing.">
        <table className="race__table ending__table">
          <thead>
            <tr>
              <th scope="col">you</th>
              <th scope="col">the real project</th>
            </tr>
          </thead>
          {rows.map((r) => (
            <tbody key={r.what}>
              <tr>
                <th scope="rowgroup" colSpan={2}>
                  {r.what}
                </th>
              </tr>
              <tr>
                <td data-won="true">{r.you}</td>
                <td>{r.real}</td>
              </tr>
            </tbody>
          ))}
        </table>
        <p>
          Moheeb built everything behind these three. To work together, write to{' '}
          <span className="ending__mail">{profile.email}</span>
        </p>
        <div className="race__actions">
          <a className="hud__start" href={`mailto:${profile.email}`}>
            Email Moheeb
          </a>
          <button type="button" className="hud__btn" onClick={() => void saveCard(rows)}>
            Save the card
          </button>
          <button type="button" className="hud__btn" onClick={keepPlaying}>
            Keep playing
          </button>
        </div>
      </Panel>
    </div>
  );
}

const W = 1200;
const H = 675;

/** Draws the card as a picture and hands it to the browser as a download. */
async function saveCard(rows: Row[]) {
  const style = getComputedStyle(document.documentElement);
  const condensed = `700 1px ${style.getPropertyValue('--font-condensed')}`;
  const mono = `400 1px ${style.getPropertyValue('--font-mono')}`;
  const font = (of: string, size: number) => of.replace('1px', `${size}px`);
  await Promise.allSettled([condensed, mono].map((f) => document.fonts.load(font(f, 20))));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.fillStyle = COLORS.ground;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#152c50';
  for (let x = 37.5; x < W; x += 37.5) c.fillRect(x, 0, 1, H);
  for (let y = 37.5; y < H; y += 37.5) c.fillRect(0, y, W, 1);
  c.strokeStyle = COLORS.cyan;
  c.lineWidth = 2;
  c.strokeRect(24, 24, W - 48, H - 48);

  const words = (text: string, x: number, y: number, f: string, color: string) => {
    c.font = f;
    c.fillStyle = color;
    c.fillText(text, x, y);
  };
  words('sheet 00 / finished', 72, 92, font(mono, 22), COLORS.muted);
  words('I built the whole drawing.', 72, 154, font(condensed, 58), COLORS.ink);
  words('you', 72, 212, font(mono, 20), COLORS.muted);
  words('the real project', 560, 212, font(mono, 20), COLORS.muted);
  rows.forEach((r, i) => {
    const y = 232 + i * 98;
    c.fillStyle = COLORS.cyan;
    c.fillRect(72, y, W - 144, 1.5);
    words(r.what, 72, y + 34, font(mono, 20), COLORS.muted);
    words(r.you, 72, y + 72, font(condensed, 34), COLORS.sand);
    words(r.real, 560, y + 72, font(condensed, 30), COLORS.ink);
  });
  c.fillStyle = COLORS.cyan;
  c.fillRect(72, 526, W - 144, 1.5);
  words(profile.name, 72, 580, font(condensed, 34), COLORS.ink);
  words(`${profile.email}   ${window.location.host}`, 72, 614, font(mono, 19), COLORS.cyan);
  const [left, top, wide] = SIGNATURE.viewBox.split(' ').map(Number) as [number, number, number];
  c.save();
  c.translate(W - 72 - wide * 1.02, 538);
  c.scale(1.02, 1.02);
  c.translate(-left, -top);
  c.fillStyle = COLORS.sand;
  c.fill(new Path2D(SIGNATURE.d));
  c.restore();

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'moheeb-abusamra-sheet-00.png';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
