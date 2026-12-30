/** M42 · İstemci (src/lib/password.ts) ve sunucu (validate.newPassword) şifre kuralları AYNI olmalı. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newPassword } from '../src/validate.ts';
import { passwordChecks, passwordFormValid, passwordProblem } from '../../ai-app/src/lib/password.ts';
import { CALLBACK_SCRIPT } from '../src/account.ts';

const serverOk = (pw: string) => {
  try {
    newPassword(pw);
    return true;
  } catch {
    return false;
  }
};

const SAMPLES = [
  '', ' ', '        ', 'abc', 'abcdefg', 'abcdefgh', '12345678', '!!!!!!!!', 'abcdefg1', 'abcdef12', 'abcdefg!', '1234567!', 'şifre123', 'ŞİFREĞÜ1',
  'a1'.repeat(36), 'a1'.repeat(36) + 'x', 'a'.repeat(73), 'abc 1234', '       1a', 'ab12', 'Abcdefgh', 'abc_defg', '1234 5678', 'पासवर्ड12', '😀😀😀😀a1b2',
];

test('M42 · istemci ve sunucu aynı şifreleri kabul/ret eder', () => {
  for (const pw of SAMPLES) assert.equal(passwordProblem(pw) === null, serverOk(pw), `uyuşmazlık: ${JSON.stringify(pw)}`);
});

test('M42 · koşullar: 8 karakter, iki tür, eşleşme; boş şifreler eşleşmiş sayılmaz', () => {
  assert.deepEqual(passwordChecks('', ''), { length: false, kinds: false, match: false });
  assert.deepEqual(passwordChecks('abc', 'abc'), { length: false, kinds: false, match: true });
  assert.deepEqual(passwordChecks('abcdef12', ''), { length: true, kinds: true, match: false });
  assert.deepEqual(passwordChecks('abcdef12', 'abcdef12'), { length: true, kinds: true, match: true });
  assert.deepEqual(passwordChecks('abcdef12', 'abcdef13'), { length: true, kinds: true, match: false });
  assert.equal(passwordFormValid('abcdef12', 'abcdef12'), true);
  assert.equal(passwordFormValid('abcdefgh', 'abcdefgh'), false);
  assert.equal(passwordFormValid('', ''), false);
});

test('M42 · sıfırlama bağlantısı sayfası da iki tür kuralını ve 72 sınırını denetler', () => {
  assert.match(CALLBACK_SCRIPT, /k<2/);
  assert.match(CALLBACK_SCRIPT, /\\p\{L\}/);
  assert.match(CALLBACK_SCRIPT, /p\.length>72/);
});
