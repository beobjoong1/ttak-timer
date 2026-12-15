import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sino, duration, announce, startText, clockText, CLIPS, toText, startClips, announceClips, clockClips, doneClips, leftClips, ACTS, MARKS } from './say.js';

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

test('녹음 조각 — 필요한 조각이 다 있고, 이어 붙이면 기기 목소리와 같은 말', () => {
  const need = new Set();
  for (let min = 1; min <= 99; min++) {
    const total = min * 60;
    for (const act of ['timer', ...ACTS.map(a => a.key)]) [...startClips(total, act), ...doneClips(act)].forEach(id => need.add(id));
    for (let s = total; s >= 0; s--) {
      for (const marks of Object.values(MARKS)) announceClips(s, total, marks).forEach(id => need.add(id));
      leftClips(s).forEach(id => need.add(id));
    }
  }
  need.add('good'); // 다 했어요 버튼
  for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m++) {
    clockClips(h, m).forEach(id => need.add(id));
    assert.equal(toText(clockClips(h, m)), `지금은 ${clockText(h, m)}이에요`);
  }
  assert.deepEqual([...need].filter(id => !(id in CLIPS)), []);
  assert.deepEqual(Object.keys(CLIPS).filter(id => !need.has(id)), []); // 안 쓰는 조각을 녹음하느라 크레딧을 쓰지 않게
  assert.equal(Object.keys(CLIPS).length, 308);
  assert.equal(toText(startClips(300)), '오 분 타이머를 시작해요');
});
