// 소리 내어 읽을 글자. 숫자를 한글로 풀어 써서 TTS 엔진마다 "5분"을 다르게 읽는 일이 없게 한다.
const DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const HOURS = ['열두', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'];
// 남은 시간을 알려 주는 때(초). 시작 시간과 같으면 말하지 않는다. 부모 설정에서 자주/가끔을 고른다.
export const MARKS = {
  often: [1800, 1200, 900, 600, 300, 180, 120, 60, 30, 10],
  few: [300, 60, 10],
};

// 활동 카드: 기본 시간(분)과 시작·끝에 하는 말. 4살 기준 — 끝나면 다음에 할 일을 말해 준다.
export const ACTS = [
  { key: 'brush', name: '양치', min: 2, hi: '양치할 시간이에요', bye: '양치 끝! 잘했어요' },
  { key: 'tidy', name: '정리', min: 5, hi: '정리할 시간이에요', bye: '정리 끝! 잘했어요' },
  { key: 'wash', name: '씻기', min: 10, hi: '씻을 시간이에요', bye: '다 씻었어요! 잘했어요' },
  { key: 'meal', name: '밥', min: 30, hi: '밥 먹을 시간이에요', bye: '밥 먹는 시간이 끝났어요' },
  { key: 'dress', name: '옷 입기', min: 5, hi: '옷 입을 시간이에요', bye: '옷 입기 끝! 잘했어요' },
  { key: 'video', name: '영상', min: 20, hi: '영상 보는 시간이에요', bye: '영상 시간 끝! 이제 그만 봐요' },
  { key: 'play', name: '놀이', min: 15, hi: '놀이 시간이에요', bye: '놀이 시간 끝! 이제 정리해요' },
  { key: 'sleep', name: '잠자리', min: 10, hi: '잠잘 준비할 시간이에요', bye: '이제 잘 시간이에요. 잘 자요' },
];
// 순서판에만 나오는 일 — 따로 타이머를 맞출 일이 드물어 카드 판에는 안 올린다. min 0 = 타이머 없이 "다 했어요"만.
export const MORE = [
  { key: 'toilet', name: '화장실', min: 0, hi: '화장실 갈 시간이에요', bye: '화장실 끝! 잘했어요' },
  { key: 'bag', name: '가방', min: 0, hi: '가방 챙길 시간이에요', bye: '가방 챙기기 끝! 잘했어요' },
  { key: 'shoes', name: '신발', min: 0, hi: '신발 신을 시간이에요', bye: '신발 신기 끝! 잘했어요' },
];
export const STEPS = [...ACTS, ...MORE];

// 순서판 기본값: [일, 분]. 부모가 바꾼다.
export const ROUTINES = [
  { key: 'morning', name: '아침 준비', icon: 'sun', steps: [['toilet', 0], ['wash', 5], ['dress', 5], ['meal', 20], ['brush', 2], ['bag', 0]] },
  { key: 'night', name: '저녁 준비', icon: 'sleep', steps: [['tidy', 5], ['wash', 10], ['brush', 2], ['sleep', 0]] },
];

// 기다리기 판: 무엇이 끝날 때까지인지 그림으로 보이고, 기다리는 동안 할 일을 아이가 고른다.
export const WAITS = [
  { key: 'call', name: '통화', label: '통화 끝날 때까지' },
  { key: 'cook', name: '요리', label: '요리 끝날 때까지' },
  { key: 'car', name: '차', label: '도착할 때까지' },
];
export const PASTIMES = [
  { key: 'draw', name: '그림', say: '그림 그리면서 기다려요' },
  { key: 'book', name: '책', say: '책 보면서 기다려요' },
  { key: 'song', name: '노래', say: '노래 부르면서 기다려요' },
];

// 1..99 → 일, 십, 십오, 이십 (분·초를 읽는 한자어 수)
export function sino(n) {
  const t = Math.floor(n / 10), o = n % 10;
  return (t > 1 ? DIGITS[t] : '') + (t ? '십' : '') + DIGITS[o];
}

// 초 → "오 분", "일 분 삼십 초", "삼십 초"
export function duration(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return [m && `${sino(m)} 분`, s && `${sino(s)} 초`].filter(Boolean).join(' ');
}

// 말은 미리 녹음할 수 있는 조각(id)으로 나눈다. 녹음 목소리는 조각 파일을 이어 틀고,
// 기기 목소리는 같은 조각의 글자를 이어 읽는다 — 그래서 두 목소리가 하는 말이 늘 같다.
// 조각은 문장 단위로 둔다: "일 분"처럼 짧게 따로 녹음하면 일레븐랩스가 한국어로 못 잡아
// "Il Bun", "Sí, sí" 처럼 외국어 억양이 됐다(2026-12-15 받아쓰기 실측).
export const CLIPS = {
  done: '시간이 다 됐어요!', sharp: '정각이에요', soon: '곧 끝나요', good: '잘했어요!',
  alldone: '전부 다 했어요! 최고예요', thanks: '기다려 줘서 고마워요!', sticker: '별 하나 붙였어요!',
};
for (const s of [30, 10]) CLIPS[`r${s}`] = `${duration(s)} 남았어요`;
for (let n = 1; n <= 99; n++) CLIPS[`l${n}`] = `${sino(n)} 분 남았어요`;
for (let n = 1; n <= 5; n++) CLIPS[`c${n}`] = sino(n);
for (let n = 1; n <= 99; n++) CLIPS[`s${n}`] = `${sino(n)} 분 타이머를 시작해요`;
for (let n = 1; n <= 12; n++) {
  CLIPS[`am${n}`] = `지금은 오전 ${HOURS[n % 12]} 시`;
  CLIPS[`pm${n}`] = `지금은 오후 ${HOURS[n % 12]} 시`;
}
for (let n = 1; n <= 59; n++) CLIPS[`n${n}`] = `${sino(n)} 분이에요`;
// 시계 배우기: 아이가 돌려 놓은 바늘(오전·오후 없이 "세 시"), 약속 시각("긴 바늘이 육까지 가면, 밥 먹을 시간이에요"). "사에 가면"은 "세 가면", "오에"는 "왜", "구에"는 "구해"로 받아써졌다(12-15) — 숫자에 "에"가 붙으면 뭉개진다.
for (let n = 1; n <= 12; n++) {
  CLIPS[`h${n}`] = `${HOURS[n % 12]} 시`;
  CLIPS[`k${n}`] = `긴 바늘이 ${sino(n)}까지 가면,`;
}
// 밤 불빛: 아이가 화면을 누르면
CLIPS.night = '아직 자는 시간이에요. 조금 더 자요';
CLIPS.morning = '일어나도 돼요! 좋은 아침이에요';
for (const a of STEPS) {
  CLIPS[`hi_${a.key}`] = a.hi;
  CLIPS[`bye_${a.key}`] = a.bye;
}

for (const w of WAITS) CLIPS[`w_${w.key}`] = `${w.label} 기다려요`;
for (const p of PASTIMES) CLIPS[`p_${p.key}`] = p.say;

export const toText = ids => ids.map(id => CLIPS[id]).join(' ');
const isAct = act => STEPS.some(a => a.key === act);
const markClip = s => (s % 60 ? `r${s}` : `l${s / 60}`);

// 타이머 길이는 1~99분, 순서판의 타이머 없는 일은 0. 활동으로 시작하면 무엇을 할 시간인지 먼저 말한다.
export const startClips = (total, act) => [...(isAct(act) ? [`hi_${act}`] : []), ...(total ? [`s${total / 60}`] : [])];
export const waitClips = (wait, total) => [`w_${wait}`, `s${total / 60}`];
export const doneClips = act => [isAct(act) ? `bye_${act}` : 'done'];

// 화면의 남은 초가 바뀔 때마다 부른다. 말할 게 없으면 [].
export function announceClips(left, total, marks = MARKS.often) {
  if (left === 0) return ['done'];
  if (left <= 5) return [`c${left}`]; // 화면 숫자 그대로: 오, 사, 삼, 이, 일
  if (left < total && marks.includes(left)) return [markClip(left)];
  return [];
}

// 아이가 원판을 눌러 물어볼 때. 1분 넘게 남았으면 분으로 반올림, 그 아래는 "곧 끝나요".
export const leftClips = left => (left >= 60 ? [`l${Math.round(left / 60)}`] : left > 0 ? ['soon'] : []);

export const clockClips = (h, m) => [`${h < 12 ? 'am' : 'pm'}${h % 12 || 12}`, m ? `n${m}` : 'sharp'];
export const handClips = (h, m) => [`h${h % 12 || 12}`, m ? `n${m}` : 'sharp'];
// 약속 시각의 분(5분 단위) → 긴 바늘이 가리킬 숫자. 0분이면 십이.
export const promiseClips = (m, act) => [`k${m / 5 || 12}`, `hi_${act}`];

// 약속 시각(자정부터 분) 가운데 한 시간 안에 오는 가장 가까운 것. 긴 바늘이 한 바퀴 안에 닿는 것만 시계에 칠한다.
export function nextPromise(ats, now) {
  let best = null;
  for (const [key, at] of Object.entries(ats)) {
    const left = (at - now + 1440) % 1440;
    if (left > 0 && left < 60 && (!best || left < best.left)) best = { key, at, left };
  }
  return best;
}

// 긴 바늘을 m 분 자리로 돌리면 짧은 바늘도 따라간다 — 12를 넘어가면 한 시간 더하거나 뺀다. total = 12시간 안의 분(0~719)
export function turn(total, m) {
  let d = m - total % 60;
  if (d > 30) d -= 60;
  else if (d < -30) d += 60;
  return (total + d + 720) % 720;
}

export const startText = (total, act) => toText(startClips(total, act));
export const announce = (left, total, marks) => toText(announceClips(left, total, marks));

// 화면에 쓰는 시각: "오후 세 시 십오 분", "오전 열두 시 정각"
export function clockText(h, m) {
  return `${h < 12 ? '오전' : '오후'} ${HOURS[h % 12]} 시 ${m ? `${sino(m)} 분` : '정각'}`;
}
