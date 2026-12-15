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
export const CLIPS = { done: '시간이 다 됐어요!', sharp: '정각이에요', soon: '곧 끝나요', good: '잘했어요!' };
for (const s of [30, 10]) CLIPS[`r${s}`] = `${duration(s)} 남았어요`;
for (let n = 1; n <= 99; n++) CLIPS[`l${n}`] = `${sino(n)} 분 남았어요`;
for (let n = 1; n <= 5; n++) CLIPS[`c${n}`] = sino(n);
for (let n = 1; n <= 99; n++) CLIPS[`s${n}`] = `${sino(n)} 분 타이머를 시작해요`;
for (let n = 1; n <= 12; n++) {
  CLIPS[`am${n}`] = `지금은 오전 ${HOURS[n % 12]} 시`;
  CLIPS[`pm${n}`] = `지금은 오후 ${HOURS[n % 12]} 시`;
}
for (let n = 1; n <= 59; n++) CLIPS[`n${n}`] = `${sino(n)} 분이에요`;
for (const a of ACTS) {
  CLIPS[`hi_${a.key}`] = a.hi;
  CLIPS[`bye_${a.key}`] = a.bye;
}

export const toText = ids => ids.map(id => CLIPS[id]).join(' ');
const isAct = act => ACTS.some(a => a.key === act);
const markClip = s => (s % 60 ? `r${s}` : `l${s / 60}`);

// 타이머 길이는 늘 1~99분이다. 활동 카드로 시작하면 무엇을 할 시간인지 먼저 말한다.
export const startClips = (total, act) => [...(isAct(act) ? [`hi_${act}`] : []), `s${total / 60}`];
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

export const startText = (total, act) => toText(startClips(total, act));
export const announce = (left, total, marks) => toText(announceClips(left, total, marks));

// 화면에 쓰는 시각: "오후 세 시 십오 분", "오전 열두 시 정각"
export function clockText(h, m) {
  return `${h < 12 ? '오전' : '오후'} ${HOURS[h % 12]} 시 ${m ? `${sino(m)} 분` : '정각'}`;
}
