/**
 * M42 · Şifre kuralları — TEK kaynak (kayıt, şifre değiştirme ve şifre sıfırlama aynı işlevleri kullanır).
 * Sunucudaki kural (server/src/validate.ts → newPassword) ile aynıdır; biri değişirse diğeri de değişmelidir
 * (server/tests/password-rules.test.ts ikisini aynı örneklerle karşılaştırır). Kurallar GEVŞETİLMEZ.
 */
export const PW_MIN = 8;
export const PW_MAX = 72;

/** Harf, rakam ve simgeden kaç TÜR var (0–3) */
export function passwordKinds(pw: string): number {
  return [/\p{L}/u, /\d/, /[^\p{L}\d\s]/u].filter((r) => r.test(pw)).length;
}

export interface PasswordChecks {
  /** En az 8 karakter */
  length: boolean;
  /** Harf, rakam, simgeden en az iki tür */
  kinds: boolean;
  /** Şifre ve tekrarı aynı — boş şifreler HİÇBİR ZAMAN eşleşmiş sayılmaz */
  match: boolean;
}

export function passwordChecks(pw: string, pw2 = ''): PasswordChecks {
  return {
    length: pw.length >= PW_MIN,
    kinds: passwordKinds(pw) >= 2,
    match: pw.length > 0 && pw2.length > 0 && pw === pw2,
  };
}

/** İlk sorunun kullanıcıya gösterilecek metni; sorun yoksa null */
export function passwordProblem(pw: string): string | null {
  if (pw.length < PW_MIN) return 'Şifre en az 8 karakter olmalı.';
  if (pw.length > PW_MAX) return 'Şifre en fazla 72 karakter olabilir.';
  if (passwordKinds(pw) < 2) return 'Şifre harf, rakam ve simgeden en az ikisini içermeli.';
  return null;
}

/** Form gönderilebilir mi: kurallar sağlanmış VE iki alan aynı */
export const passwordFormValid = (pw: string, pw2: string): boolean => passwordProblem(pw) === null && passwordChecks(pw, pw2).match;
