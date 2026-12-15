import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sino, duration, announce, startText, clockText } from './say.js';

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
