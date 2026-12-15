import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sino, duration, announce, startText, clockText, CLIPS, toText, startClips, announceClips, clockClips, doneClips, leftClips, ACTS, MARKS, STEPS, ROUTINES, WAITS, PASTIMES, waitClips, handClips, promiseClips, nextPromise, turn } from './say.js';

test('한자어 수', () => {
  assert.deepEqual([1, 5, 10, 15, 20, 30, 45, 99].map(sino), ['일', '오', '십', '십오', '이십', '삼십', '사십오', '구십구']);
});

test('남은 시간 — 분과 초를 섞지 않는다', () => {
  assert.equal(duration(300), '오 분');
  assert.equal(duration(90), '일 분 삼십 초');
  assert.equal(duration(30), '삼십 초');
  assert.equal(announce(300, 600), '오 분 남았어요'); // 다른 앱은 여기서 "5초"라고 했다
  assert.equal(startText(600), '십 분 타이머를 시작해요');
});

test('알림은 정해진 때에만', () => {
  assert.equal(announce(600, 600), ''); // 시작 시간은 따로 말한다
  assert.equal(announce(299, 600), '');
  assert.equal(announce(10, 600), '십 초 남았어요');
});

test('10분 타이머가 처음부터 끝까지 하는 말', () => {
  const said = [];
  for (let s = 599; s >= 0; s--) if (announce(s, 600)) said.push(announce(s, 600));
  assert.deepEqual(said, [
    '오 분 남았어요', '삼 분 남았어요', '이 분 남았어요', '일 분 남았어요', '삼십 초 남았어요', '십 초 남았어요',
    '오', '사', '삼', '이', '일', '시간이 다 됐어요!',
  ]);
});

test('미리 알림 가끔 — 5분·1분·10초 전만', () => {
  const said = [];
  for (let s = 599; s > 5; s--) if (announce(s, 600, MARKS.few)) said.push(announce(s, 600, MARKS.few));
  assert.deepEqual(said, ['오 분 남았어요', '일 분 남았어요', '십 초 남았어요']);
});

test('활동 카드 — 무엇을 할 시간인지 말하고, 끝나면 다음 일을 말한다', () => {
  assert.equal(startText(120, 'brush'), '양치할 시간이에요 이 분 타이머를 시작해요');
  assert.equal(startText(300, 'timer'), '오 분 타이머를 시작해요'); // 그냥 타이머
  assert.equal(toText(doneClips('play')), '놀이 시간 끝! 이제 정리해요');
  assert.equal(toText(doneClips('timer')), '시간이 다 됐어요!');
  assert.equal(new Set(ACTS.map(a => a.key)).size, ACTS.length);
});

test('순서판 — 타이머 없는 일은 무엇을 할지만, 기다리기는 무엇이 끝날 때까지인지', () => {
  assert.equal(startText(0, 'toilet'), '화장실 갈 시간이에요');
  assert.equal(startText(300, 'dress'), '옷 입을 시간이에요 오 분 타이머를 시작해요');
  assert.equal(toText(waitClips('car', 600)), '도착할 때까지 기다려요 십 분 타이머를 시작해요');
  assert.equal(new Set(STEPS.map(a => a.key)).size, STEPS.length);
  for (const r of ROUTINES) for (const [k, m] of r.steps) {
    assert.ok(STEPS.some(a => a.key === k), k);
    assert.ok(Number.isInteger(m) && m >= 0 && m <= 99, `${k} ${m}`);
  }
});

test('원판을 누르면 — 분은 반올림, 1분 아래는 곧 끝나요', () => {
  assert.equal(toText(leftClips(102)), '이 분 남았어요'); // 1:42
  assert.equal(toText(leftClips(89)), '일 분 남았어요');
  assert.equal(toText(leftClips(60)), '일 분 남았어요');
  assert.equal(toText(leftClips(59)), '곧 끝나요');
  assert.equal(toText(leftClips(99 * 60)), '구십구 분 남았어요');
  assert.deepEqual(leftClips(0), []);
});

test('카운트다운은 화면 숫자 그대로', () => {
  assert.deepEqual([5, 4, 3, 2, 1].map(s => announce(s, 60)), ['오', '사', '삼', '이', '일']);
  assert.equal(announce(0, 60), '시간이 다 됐어요!');
});

test('시계 — 시는 고유어, 분은 한자어', () => {
  assert.equal(clockText(15, 15), '오후 세 시 십오 분');
  assert.equal(clockText(0, 0), '오전 열두 시 정각');
  assert.equal(clockText(12, 30), '오후 열두 시 삼십 분');
  assert.equal(clockText(9, 5), '오전 아홉 시 오 분');
});

test('시계 배우기 — 돌려 놓은 바늘과 약속 시각', () => {
  assert.equal(toText(handClips(3, 15)), '세 시 십오 분이에요');
  assert.equal(toText(handClips(0, 0)), '열두 시 정각이에요');
  assert.equal(toText(promiseClips(30, 'meal')), '긴 바늘이 육까지 가면, 밥 먹을 시간이에요');
  assert.equal(toText(promiseClips(0, 'sleep')), '긴 바늘이 십이까지 가면, 잠잘 준비할 시간이에요');
  // 짧은 바늘이 따라간다: 12를 앞으로 넘으면 한 시간 더, 뒤로 넘으면 한 시간 빼기
  assert.equal(turn(55, 0), 60); // 12:55 → 1:00
  assert.equal(turn(60, 55), 55); // 1:00 → 12:55
  assert.equal(turn(0, 55), 715); // 12:00 → 11:55
  assert.equal(turn(715, 5), 5); // 11:55 → 12:05
  assert.equal(turn(130, 30), 150); // 2:10 → 2:30
  assert.equal(turn(130, 35), 155); // 2:10 → 2:35
  assert.equal(turn(130, 45), 105); // 2:10 에서 45분 자리를 잡으면 가까운 쪽(뒤로) → 1:45
});

test('약속은 한 시간 안에 오는 가장 가까운 것만', () => {
  const ats = { meal: 12 * 60 + 30, sleep: 20 * 60 + 30, brush: 5 };
  assert.deepEqual(nextPromise(ats, 12 * 60), { key: 'meal', at: 750, left: 30 });
  assert.equal(nextPromise(ats, 12 * 60 + 30), null); // 닿으면 지운다
  assert.equal(nextPromise(ats, 11 * 60 + 30), null); // 딱 한 시간이면 한 바퀴 전부라 아직
  assert.deepEqual(nextPromise(ats, 23 * 60 + 50), { key: 'brush', at: 5, left: 15 }); // 자정 넘어
  assert.deepEqual(nextPromise({ a: 100, b: 90 }, 60), { key: 'b', at: 90, left: 30 });
  assert.equal(nextPromise({}, 0), null);
});

test('녹음 조각 — 필요한 조각이 다 있고, 이어 붙이면 기기 목소리와 같은 말', () => {
  const need = new Set();
  for (let min = 1; min <= 99; min++) {
    const total = min * 60;
    for (const act of ['timer', ...STEPS.map(a => a.key)]) [...startClips(total, act), ...doneClips(act)].forEach(id => need.add(id));
    for (const w of WAITS) waitClips(w.key, total).forEach(id => need.add(id));
    for (let s = total; s >= 0; s--) {
      for (const marks of Object.values(MARKS)) announceClips(s, total, marks).forEach(id => need.add(id));
      leftClips(s).forEach(id => need.add(id));
    }
  }
  for (const a of STEPS) startClips(0, a.key).forEach(id => need.add(id)); // 순서판의 타이머 없는 일
  for (const p of PASTIMES) need.add(`p_${p.key}`);
  for (const id of ['good', 'alldone', 'thanks', 'sticker', 'night', 'morning']) need.add(id); // 다 했어요 · 순서 끝 · 기다리기 끝 · 별 스티커 · 밤 불빛
  for (let h = 0; h < 12; h++) for (let m = 0; m < 60; m += 5) { // 바늘 돌리기는 5분씩
    handClips(h, m).forEach(id => need.add(id));
    for (const a of ACTS) promiseClips(m, a.key).forEach(id => need.add(id));
  }
  for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m++) {
    clockClips(h, m).forEach(id => need.add(id));
    assert.equal(toText(clockClips(h, m)), `지금은 ${clockText(h, m)}이에요`);
  }
  assert.deepEqual([...need].filter(id => !(id in CLIPS)), []);
  assert.deepEqual(Object.keys(CLIPS).filter(id => !need.has(id)), []); // 안 쓰는 조각을 녹음하느라 크레딧을 쓰지 않게
  assert.equal(Object.keys(CLIPS).length, 349);
  assert.equal(toText(startClips(300)), '오 분 타이머를 시작해요');
});
