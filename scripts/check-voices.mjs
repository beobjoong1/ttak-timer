// 녹음 조각을 앱이 트는 그대로 이어 붙여 일레븐랩스 받아쓰기에 넣고, 한국어로 들리는지 본다.
//   ELEVENLABS_KEY_FILE=… node scripts/check-voices.mjs [조각묶음 …]   예) s1 am3+n15 c5+c4+c3+c2+c1
// "+"로 이은 묶음은 이어 붙이고, c(카운트다운)는 실제처럼 1초 간격으로 둔다.
// 짧은 조각 하나만 넣으면 받아쓰기가 언어를 못 잡아(eng 0.21 등) 판정이 안 된다 — 문장이 되게 묶어 넣는다.
import { readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toText, sino } from '../say.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const key = process.env.ELEVENLABS_API_KEY || readFileSync(process.env.ELEVENLABS_KEY_FILE, 'utf8').trim();
const voices = JSON.parse(readFileSync(join(ROOT, 'voices/voices.json'), 'utf8')).map(v => v.key);
const groups = (process.argv.slice(2).length ? process.argv.slice(2) : ['s1', 's5', 'am3+n15', 'pm12+n1', 'c5+c4+c3+c2+c1']).map(g => g.split('+'));

// 한꺼번에 많이 보내면 429 로 막힌다 — 2·4·8초 쉬고 다시
async function stt(file) {
  for (let wait = 2; ; wait *= 2) {
    const fd = new FormData();
    fd.append('model_id', 'scribe_v1');
    fd.append('file', new Blob([readFileSync(file)]), 'a.wav');
    const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': key }, body: fd });
    if (res.ok) return res.json();
    if (wait > 8) throw new Error(`받아쓰기 ${res.status}`);
    await new Promise(r => setTimeout(r, wait * 1000));
  }
}

// 판정은 받아쓴 글자로 한다: 한글이어야 하고, 영어 낱말("Il Bun", "Sí")이 없어야 하고, 숫자가 맞아야 한다.
// 언어 점수(language_probability)는 못 믿는다 — 짧은 말은 목소리가 달라도 "곧 끝나요." eng 0.21 처럼 똑같이 나와
// 소리가 아니라 받아쓴 글자로 매기는 것 같다. 두리 s1 "2분", 세나 s5 "오픈"은 kor 1.00 이었다.
const HOURS = ['열두', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'];
const nums = ids => ids.flatMap(id => {
  const [, k, n] = id.match(/^([a-z]+)(\d*)/);
  if (['s', 'n', 'l'].includes(k)) return [new RegExp(`(^|[^0-9])${n} ?분|${sino(+n)} ?분`)];
  if (k === 'am' || k === 'pm' || k === 'h') return [new RegExp(`(^|[^0-9])${n} ?시|${HOURS[n % 12]} ?시`)];
  // 받아쓰기는 "십일까지"를 날짜처럼 "10일까지"로 적는다
  if (k === 'k') return [new RegExp(`(^|[^0-9])${n} ?까지|${sino(+n)} ?까지|${sino(+n).replace(/^십/, '10')} ?까지`)];
  return [];
});

let bad = 0;
for (const v of voices) {
  const rows = [];
  for (let at = 0; at < groups.length; at += 4) rows.push(...await Promise.all(groups.slice(at, at + 4).map(async (ids, i) => {
    const k = at + i;
    const out = join(tmpdir(), `kt-check-${v}-${k}.wav`); // mp3 로 이으면 lame 이 가끔 멈춘다
    const count = ids.every(id => /^c\d/.test(id));
    const pad = count ? 'whole_dur=1' : 'pad_dur=0';
    execFileSync('ffmpeg', ['-v', 'error', '-y', ...ids.flatMap(id => ['-i', join(ROOT, 'voices', v, `${id}.mp3`)]),
      '-filter_complex', ids.map((_, i) => `[${i}:a]apad=${pad}[a${i}];`).join('') + ids.map((_, i) => `[a${i}]`).join('') + `concat=n=${ids.length}:v=0:a=1`, out]);
    try {
      const j = await stt(out);
      // 카운트다운은 숫자 한 글자씩이라 언어를 못 정한다("5, 4, 3, 2, 1." eng 0.21) — 내용이 차례대로 맞는지로 본다
      const ok = count ? /[5오][^0-9가-힣]*[4사][^0-9가-힣]*[3삼][^0-9가-힣]*[2이][^0-9가-힣]*[1일]/.test(j.text) : /[가-힣]/.test(j.text) && !/[A-Za-zÀ-ÿ]{2,}/.test(j.text) && nums(ids).every(r => r.test(j.text));
      if (!ok) bad++;
      return `${ok ? '  ' : '✗ '}${ids.join('+')} → "${j.text}"`;
    } finally { rmSync(out); }
  })));
  console.log(`${v}\n${rows.join('\n')}`);
}
console.log(`\n기대한 말: ${groups.map(ids => `"${toText(ids)}"`).join(' / ')}`);
console.log(bad ? `어긋난 묶음 ${bad}개` : '전부 한글로, 숫자도 맞게 받아써짐');
