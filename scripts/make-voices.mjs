// say.js 의 조각(CLIPS)을 voices/voices.json 의 목소리마다 일레븐랩스로 녹음해 voices/<key>/<id>.mp3 로 둔다.
//   node scripts/make-voices.mjs --dry   몇 번·몇 자인지만 센다
//   node scripts/make-voices.mjs         녹음한다 (이미 있는 파일은 건너뛴다 — 다시 돌려도 크레딧을 두 번 안 쓴다)
//   --voice=aria  그 목소리만 · --ids=<정규식>  그 조각만 (지우고 다시 녹음할 때)
// 키: ELEVENLABS_API_KEY 환경변수, 없으면 ELEVENLABS_KEY_FILE 이 가리키는 파일. 값은 찍지 않는다.
// 라이브러리 목소리는 계정에 먼저 추가돼 있어야 한다.
import { CLIPS } from '../say.js';
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = name => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const voices = JSON.parse(readFileSync(join(ROOT, 'voices/voices.json'), 'utf8')).filter(v => v.id && (!arg('voice') || v.key === arg('voice')));

// "일", "일 분", "세 시"처럼 짧은 말을 따로 녹음하면 일레븐랩스가 한국어로 못 잡고 "Il Bun", "Sí, sí" 같은
// 외국어 억양이 됐다. "세 시, 일 분이에요."도 스페인어로 읽혔다. 그래서 한국어 문장을 먼저 말하고 0.6초 쉰 뒤
// 그 말을 하게 해서, 쉼 뒤만 남긴다(2026-12-15 받아쓰기 실측). 문장 속 글자 시각표로 자르면 옆 글자가 딸려 왔다.
// 카운트다운은 숫자 하나씩 따로 하면 말을 삼키기도 해서("오." 무음) 한 번에 쉼을 끼워 말하게 하고 쉼마다 자른다.
const BREAK = ' <break time="0.6s" /> ';
const PRE = { n: '지금은 오후 세 시.', am: '시계를 볼게요.', pm: '시계를 볼게요.', h: '시계를 볼게요.', k: '시계를 볼게요.' };
const COUNT = ['c5', 'c4', 'c3', 'c2', 'c1'];
const TAKES = [{ ids: COUNT, cut: true, text: '이제 숫자를 세요.' + BREAK + COUNT.map(id => `${CLIPS[id]}!`).join(BREAK) }];
for (const [id, t] of Object.entries(CLIPS)) {
  const pre = PRE[id.match(/^[a-z]+/)[0]];
  if (!COUNT.includes(id)) TAKES.push(pre ? { ids: [id], cut: true, text: `${pre}${BREAK}${t}${/[.,!?]$/.test(t) ? '' : '.'}` } : { ids: [id], text: t });
}
const ids = arg('ids') && new RegExp(arg('ids'));
const todo = voices.flatMap(v => TAKES.map(t => ({ v, ...t, outs: t.ids.map(id => join(ROOT, 'voices', v.key, `${id}.mp3`)) })))
  .filter(t => (!ids || t.ids.some(id => ids.test(id))) && t.outs.some(o => !existsSync(o)));
console.log(`녹음 ${todo.length}개, ${todo.reduce((n, t) => n + t.text.replace(/<[^>]+>/g, "").length, 0)}자 (쉼 태그 뺌, 청구는 이보다 적게 나왔다)`);
if (process.argv.includes('--dry') || !todo.length) process.exit(0);

const key = process.env.ELEVENLABS_API_KEY || readFileSync(process.env.ELEVENLABS_KEY_FILE, 'utf8').trim();
const api = (path, init = {}) => fetch(`https://api.elevenlabs.io${path}`, {
  ...init, headers: { 'xi-api-key': key, 'content-type': 'application/json' },
});
const used = async () => (await (await api('/v1/user/subscription')).json()).character_count;

// 앞뒤 무음을 잘라야 조각을 이어 틀 때 말 사이가 벌어지지 않는다. 첫소리가 뭉개지지 않게 20ms 만 남긴다.
// -55dB: -45dB 로는 숨소리 많은 목소리(러키)의 "사" 첫 ㅅ이 잘려 "아"가 됐다.
const TRIM = 'silenceremove=start_periods=1:start_threshold=-55dB,areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse,adelay=delays=20:all=1,apad=pad_dur=0.03';

const seconds = f => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]));

async function record({ v, ids, cut, text, outs }) {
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
  mkdirSync(dirname(outs[0]), { recursive: true });
  try {
    // 쉼 k 뒤가 조각 k. 첫 ㅅ처럼 여린 소리는 무음으로 잡히니 쉼 끝보다 0.15초 앞에서 자른다. 0.6초 쉼은 0.4초 넘는 무음으로 잡힌다. 맨 앞 무음은 건너뛴다.
    const gaps = !cut ? [[0, 0]] : [...spawnSync('ffmpeg', ['-i', raw, '-af', 'silencedetect=noise=-40dB:d=0.4', '-f', 'null', '-'], { encoding: 'utf8' }).stderr
      .matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].map(m => [+m[1], +m[2]]).filter(g => g[0] > 0.2);
    if (gaps.length < ids.length) throw new Error(`${v.key}/${ids}: 쉼이 ${gaps.length}개뿐이다`);
    ids.forEach((id, k) => {
      const to = gaps[k + 1] ? ['-to', String(gaps[k + 1][0] + 0.05)] : [];
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-ss', String(Math.max(0, gaps[k][1] - 0.15)), ...to, '-af', TRIM, '-ac', '1', '-b:a', '64k', outs[k]]);
      // 말을 삼켰거나 쉼을 잘못 잡으면 빈 조각이 된다
      if (seconds(outs[k]) < 0.12) { unlinkSync(outs[k]); throw new Error(`${v.key}/${id}: 잘라 낸 조각이 비었다`); }
    });
  } finally { unlinkSync(raw); }
}

const before = await used();
const queue = [...todo];
let n = 0;
const failed = [];
try {
  // 동시 2개 — Starter 동시 요청 한도 안
  await Promise.all([0, 1].map(async () => {
    for (let t; (t = queue.shift());) {
      // 쉼을 무시하고 붙여 말할 때가 있다(세나 pm2) — 세 번까지 다시, 그래도 안 되면 건너뛰고 끝에 알린다
      for (let i = 1; ; i++) {
        try { await record(t); break; } catch (e) { if (i === 3) { failed.push(e.message); break; } }
      }
      if (++n % 20 === 0 || n === todo.length) console.log(`${n}/${todo.length}`);
    }
  }));
} finally {
  console.log(`쓴 크레딧: ${(await used()) - before}`);
  if (failed.length) console.log(`실패 ${failed.length}개:\n${failed.join("\n")}`);
}

// 늘어진 조각 찾기 — 한 글자당 길이가 그 목소리 중앙값의 2배를 넘으면 의심(한 글자짜리는 0.9초 넘으면).
// 지우고 다시 돌리면 새로 녹음한다.
for (const v of voices) {
  const rows = Object.entries(CLIPS).filter(([id]) => existsSync(join(ROOT, 'voices', v.key, `${id}.mp3`))).map(([id, text]) => {
    const sec = seconds(join(ROOT, 'voices', v.key, `${id}.mp3`));
    const chars = text.replace(/[\s!]/g, '').length;
    return { id, sec, chars, perChar: sec / chars };
  });
  const mid = rows.map(r => r.perChar).sort((a, b) => a - b)[rows.length >> 1];
  const odd = rows.filter(r => (r.chars === 1 ? r.sec > 0.9 : r.perChar > mid * 2));
  console.log(`${v.key}: 늘어진 의심 ${odd.length}개 ${odd.map(r => r.id).join(' ')}`);
}
