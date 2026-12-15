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

export const startText = total => `${duration(total)} 타이머를 시작해요`;

// 화면의 남은 초가 바뀔 때마다 부른다. 말할 게 없으면 ''.
export function announce(left, total) {
  if (left === 0) return '시간이 다 됐어요!';
  if (left <= 5) return sino(left); // 화면 숫자 그대로: 오, 사, 삼, 이, 일
  if (left < total && MARKS.includes(left)) return `${duration(left)} 남았어요`;
  return '';
}

// 시(0..23)·분 → "오후 세 시 십오 분", "오전 열두 시 정각"
export function clockText(h, m) {
  return `${h < 12 ? '오전' : '오후'} ${HOURS[h % 12]} 시 ${m ? `${sino(m)} 분` : '정각'}`;
}
