// say.js 의 조각(CLIPS)을 voices/voices.json 의 목소리마다 일레븐랩스로 녹음해 voices/<key>/<id>.mp3 로 둔다.
//   node scripts/make-voices.mjs --dry   몇 개·몇 자인지만 센다
//   node scripts/make-voices.mjs         녹음한다 (이미 있는 파일은 건너뛴다 — 다시 돌려도 크레딧을 두 번 안 쓴다)
// 키: ELEVENLABS_API_KEY 환경변수, 없으면 ELEVENLABS_KEY_FILE 이 가리키는 파일. 값은 찍지 않는다.
// 라이브러리 목소리는 계정에 먼저 추가돼 있어야 한다.
import { CLIPS } from '../say.js';
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const voices = JSON.parse(readFileSync(join(ROOT, 'voices/voices.json'), 'utf8')).filter(v => v.id);
const todo = voices.flatMap(v => Object.entries(CLIPS).map(([id, text]) => ({ v, id, text, out: join(ROOT, 'voices', v.key, `${id}.mp3`) })))
  .filter(t => !existsSync(t.out))
  .slice(0, Number(process.argv.find(a => a.startsWith("--first="))?.slice(8)) || Infinity); // --first=N: 시험 삼아 N개만
console.log(`녹음할 조각 ${todo.length}개, ${todo.reduce((n, t) => n + t.text.length, 0)}자`);
if (process.argv.includes('--dry') || !todo.length) process.exit(0);

const key = process.env.ELEVENLABS_API_KEY || readFileSync(process.env.ELEVENLABS_KEY_FILE, 'utf8').trim();
const api = (path, init = {}) => fetch(`https://api.elevenlabs.io${path}`, {
  ...init, headers: { 'xi-api-key': key, 'content-type': 'application/json' },
});
const used = async () => (await (await api('/v1/user/subscription')).json()).character_count;

// 앞뒤 무음을 잘라야 조각을 이어 틀 때 말 사이가 벌어지지 않는다. 첫소리가 뭉개지지 않게 20ms 만 남긴다.
const TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,adelay=delays=20:all=1,apad=pad_dur=0.03';

async function record({ v, text, out }) {
  let res;
  // 429(붐빔)·5xx 는 잠깐 쉬었다 다시 — 2·4·8·16·32초
  for (let wait = 2; ; wait *= 2) {
    res = await api(`/v1/text-to-speech/${v.id}?output_format=mp3_44100_128`, {
      method: 'POST',
      // 0.65: 귀로 들어 본 실측(2026-10-23) — 기본 0.5 는 같은 말도 억양이 흔들렸다
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.65, similarity_boost: 0.75, style: 0, use_speaker_boost: true, speed: v.speed ?? 0.95 } }),
    });
    if ((res.status !== 429 && res.status < 500) || wait > 32) break;
    await res.text();
    await new Promise(r => setTimeout(r, wait * 1000));
  }
  if (!res.ok) throw new Error(`${v.key}/${text}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const raw = join(tmpdir(), `kt-${v.key}-${process.pid}-${Math.random().toString(36).slice(2)}.mp3`);
  writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
  mkdirSync(dirname(out), { recursive: true });
  try { execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', TRIM, '-ac', '1', '-b:a', '64k', out]); }
  finally { unlinkSync(raw); }
}

const before = await used();
const queue = [...todo];
let n = 0;
try {
  // 동시 2개 — Starter 동시 요청 한도 안
  await Promise.all([0, 1].map(async () => {
    for (let t; (t = queue.shift());) { await record(t); if (++n % 20 === 0 || n === todo.length) console.log(`${n}/${todo.length}`); }
  }));
} finally {
  console.log(`쓴 크레딧: ${(await used()) - before}`);
}

// 늘어진 조각 찾기 — 한 글자당 길이가 그 목소리 중앙값의 2배를 넘으면 의심(한 글자짜리는 0.9초 넘으면).
// 지우고 다시 돌리면 새로 녹음한다.
for (const v of voices) {
  const rows = Object.entries(CLIPS).map(([id, text]) => {
    const sec = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(ROOT, 'voices', v.key, `${id}.mp3`)]));
    const chars = text.replace(/[\s!]/g, '').length;
    return { id, sec, chars, perChar: sec / chars };
  });
  const mid = rows.map(r => r.perChar).sort((a, b) => a - b)[rows.length >> 1];
  const odd = rows.filter(r => (r.chars === 1 ? r.sec > 0.9 : r.perChar > mid * 2));
  console.log(`${v.key}: 늘어진 의심 ${odd.length}개 ${odd.map(r => r.id).join(' ')}`);
}
