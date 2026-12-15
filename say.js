// 소리 내어 읽을 글자. 숫자를 한글로 풀어 써서 TTS 엔진마다 "5분"을 다르게 읽는 일이 없게 한다.
const DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const HOURS = ['열두', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'];
// 남은 시간을 알려 주는 때(초). 시작 시간과 같으면 말하지 않는다.
const MARKS = [1800, 1200, 900, 600, 300, 180, 120, 60, 30, 10];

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
export const CLIPS = {
  start: '타이머를 시작해요',
  done: '시간이 다 됐어요!',
  am: '지금은 오전',
  pm: '지금은 오후',
  sharp: '정각이에요',
};
for (const s of MARKS) CLIPS[`r${s}`] = `${duration(s)} 남았어요`;
for (let n = 1; n <= 5; n++) CLIPS[`c${n}`] = sino(n);
for (let n = 1; n <= 99; n++) CLIPS[`m${n}`] = `${sino(n)} 분`;
for (let n = 1; n <= 12; n++) CLIPS[`h${n}`] = `${HOURS[n % 12]} 시`;
for (let n = 1; n <= 59; n++) CLIPS[`n${n}`] = `${sino(n)} 분이에요`;

export const toText = ids => ids.map(id => CLIPS[id]).join(' ');

// 타이머 길이는 늘 1~99분이다
export const startClips = total => [`m${total / 60}`, 'start'];

// 화면의 남은 초가 바뀔 때마다 부른다. 말할 게 없으면 [].
export function announceClips(left, total) {
  if (left === 0) return ['done'];
  if (left <= 5) return [`c${left}`]; // 화면 숫자 그대로: 오, 사, 삼, 이, 일
  if (left < total && MARKS.includes(left)) return [`r${left}`];
  return [];
}

export const clockClips = (h, m) => [h < 12 ? 'am' : 'pm', `h${h % 12 || 12}`, m ? `n${m}` : 'sharp'];

export const startText = total => toText(startClips(total));
export const announce = (left, total) => toText(announceClips(left, total));

// 화면에 쓰는 시각: "오후 세 시 십오 분", "오전 열두 시 정각"
export function clockText(h, m) {
  return `${h < 12 ? '오전' : '오후'} ${HOURS[h % 12]} 시 ${m ? `${sino(m)} 분` : '정각'}`;
}
