#!/usr/bin/env node
/**
 * NEYSEK gizli bilgi sızıntısı kontrolü (bağımlılıksız).
 *
 *   node scripts/check-secrets.mjs                 → depoya girecek tüm dosyalar
 *   node scripts/check-secrets.mjs --staged        → yalnız commit'e eklenenler (pre-commit kancası)
 *   node scripts/check-secrets.mjs --dist <klasör|dosya>...  → derlenmiş HTML / EXE / paket çıktıları
 *   node scripts/check-secrets.mjs --history       → TÜM git geçmişi (silinmiş dosyalar ve eski commit'ler dahil)
 *
 * Bulursa çıkış kodu 1 döner ve yayın/derleme durur. Bulunan değer ekrana TAM yazılmaz (maskelenir).
 * Kural listesi: docs/GUVENLIK.md
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

/** İçerik kuralları (yüksek güvenilirlikli kalıplar) */
const RULES = [
  { id: 'supabase-proje-url', re: /\b[a-z0-9]{20}\.supabase\.(?:co|in|com)\b/g },
  { id: 'supabase-pooler', re: /\bpooler\.supabase\.com\b/g },
  { id: 'supabase-publishable-key', re: /\bsb_publishable_[A-Za-z0-9_-]{16,}/g },
  { id: 'supabase-secret-key', re: /\bsb_secret_[A-Za-z0-9_-]{16,}/g },
  { id: 'jwt (anon/service_role/oturum)', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g },
  { id: 'veritabani-baglanti-dizesi', re: /\bpostgres(?:ql)?:\/\/[^\s:/@'"]+:[^\s@'"]+@/g },
  { id: 'google-gemini-api-key', re: /AIza[0-9A-Za-z_-]{35}(?![0-9A-Za-z_-])/g },
  { id: 'gustu-chat-key', re: /\bgk_live_[A-Za-z0-9_-]{8,}/g },
  { id: 'github-token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/g },
  { id: 'ozel-anahtar', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/g },
  { id: 'postgres-yedegi', re: /^-- PostgreSQL database dump/gm },
];

/** Depoya hiç girmemesi gereken dosyalar (ad kuralları) */
const FORBIDDEN_FILE = [
  { id: 'env-dosyasi', test: (n) => /^\.env(\..+)?$/.test(n) && !/\.example$/.test(n) },
  { id: 'anahtar/sertifika', test: (n) => /\.(pem|key|p12|pfx|jks|keystore)$/i.test(n) },
  { id: 'veritabani-dosyasi', test: (n) => /\.(sqlite3?|db|dump|backup|bak)$/i.test(n) },
  { id: 'yedek/dışa-aktarım', test: (n, p) => /(^|[\\/])(backups?|yedek(ler)?|exports?|private)[\\/]/i.test(p) },
];

/** Örnek yapılandırma dosyalarında DEĞERİ BOŞ olması gereken anahtarlar */
const SENSITIVE_ENV = /(KEY|SECRET|TOKEN|PASSWORD|PASS|URL|PROJECT|DATABASE|USER_AGENT|EMAIL|DSN)/i;

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'dist-share', 'release', 'out', '.vite', 'coverage']);
const BINARY = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.zip', '.mp4']);
/** Bu tarayıcının kendisi kalıpları içerdiği için içerik taramasından muaf; ad kuralları yine uygulanır. */
const SELF = join('scripts', 'check-secrets.mjs');

const mask = (s) => (s.length <= 8 ? '***' : `${s.slice(0, 6)}…(${s.length} karakter)`);

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) walk(join(dir, e.name), out);
    } else if (e.isFile()) out.push(join(dir, e.name));
  }
  return out;
}

function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n')
      .filter(Boolean)
      .map((p) => join(ROOT, p));
  } catch {
    return null;
  }
}

/**
 * Git deposu YOKSA (ör. zip'ten açılmış klasör) .gitignore kuralları burada uygulanır; böylece yerelde bulunması
 * GEREKEN ama depoya hiç girmeyecek dosyalar (server/.env, node_modules, dist…) yanlış alarm üretmez.
 * Desteklenen söz dizimi projedeki .gitignore için yeterlidir: yorum, "!" istisnası, sonda "/" (klasör), "*", "**", "?",
 * "/" içeren kalıplar köke bağlı. Yollar her işletim sisteminde "/" ile karşılaştırılır (Windows uyumlu).
 */
function gitignoreRules(dir = ROOT) {
  let text = '';
  try {
    text = readFileSync(join(dir, '.gitignore'), 'utf8');
  } catch {
    return [];
  }
  const toRe = (g) =>
    g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\u0000/g, '.*');
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const neg = l.startsWith('!');
      let pat = neg ? l.slice(1) : l;
      const dirOnly = pat.endsWith('/');
      pat = pat.replace(/\/+$/, '');
      const anchored = pat.includes('/');
      pat = pat.replace(/^\//, '');
      const body = toRe(pat);
      const tail = dirOnly ? '/.+' : '(/.+)?';
      return { neg, re: new RegExp((anchored ? '^' : '(^|.*/)') + body + tail + '$') };
    });
}
export function isGitIgnored(relPosix, rules) {
  let ignored = false;
  for (const r of rules) if (r.re.test(relPosix)) ignored = !r.neg;
  return ignored;
}

function repoFiles() {
  // git deposuysa: izlenen + izlenmeyen ama .gitignore dışında kalan dosyalar (yani commit'e girebilecekler)
  const tracked = git(['ls-files', '--cached', '--others', '--exclude-standard']);
  if (tracked) return tracked;
  const rules = gitignoreRules();
  return walk(ROOT).filter((f) => !isGitIgnored(relative(ROOT, f).split(sep).join('/'), rules));
}

export function scanFiles(files, { dist = false } = {}) {
  const findings = [];
  for (const file of files) {
    let st;
    try {
      st = statSync(file);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(basename(file)) || dist) findings.push(...scanFiles(walk(file), { dist }));
      continue;
    }
    const rel = relative(ROOT, file) || basename(file);
    const name = basename(file);
    if (!dist) {
      for (const f of FORBIDDEN_FILE) if (f.test(name, rel)) findings.push({ file: rel, line: 0, rule: f.id, sample: name });
    }
    const ext = extname(name).toLowerCase();
    if (!dist && BINARY.has(ext)) continue;
    if (!dist && rel.split(sep).join('/') === SELF.split(sep).join('/')) continue;
    if (st.size > 200 * 1024 * 1024) continue;
    const text = readFileSync(file).toString(dist && !['.html', '.js', '.css', '.json', '.txt', '.map'].includes(ext) ? 'latin1' : 'utf8');
    const lineOf = (i) => text.slice(0, i).split('\n').length;
    for (const r of RULES) {
      r.re.lastIndex = 0;
      for (const m of text.matchAll(r.re)) findings.push({ file: rel, line: lineOf(m.index), rule: r.id, sample: mask(m[0]) });
    }
    // Örnek yapılandırma dosyaları boş olmalı
    if (/\.env\.example$/.test(name)) {
      text.split('\n').forEach((l, i) => {
        const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l);
        if (m && SENSITIVE_ENV.test(m[1]) && m[2] !== '' && m[2] !== '""' && m[2] !== "''")
          findings.push({ file: rel, line: i + 1, rule: 'ornek-dosyada-deger', sample: m[1] });
      });
    }
  }
  return findings;
}

/** Git geçmişindeki her eklenen satırı ve her zaman eklenmiş dosya adını tarar (bu tarayıcının kendisi hariç). */
export function scanHistory() {
  const findings = [];
  const run = (a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  const names = run(['log', '--all', '--name-only', '--pretty=format:', '--diff-filter=A']).split('\n').filter(Boolean);
  for (const rel of new Set(names)) for (const f of FORBIDDEN_FILE) if (f.test(basename(rel), rel)) findings.push({ file: rel, line: 0, rule: `${f.id} (geçmişte)`, sample: basename(rel) });
  const log = run(['log', '--all', '-p', '--no-color', '--pretty=format:@@COMMIT %h', '--', '.', `:(exclude)${SELF.split(sep).join('/')}`]);
  let commit = '';
  for (const line of log.split('\n')) {
    if (line.startsWith('@@COMMIT ')) { commit = line.slice(9); continue; }
    if (!line.startsWith('+') || line.startsWith('+++')) continue;
    for (const r of RULES) {
      r.re.lastIndex = 0;
      for (const m of line.matchAll(r.re)) findings.push({ file: `commit ${commit}`, line: 0, rule: r.id, sample: mask(m[0]) });
    }
  }
  return findings;
}

export function report(findings, label) {
  if (!findings.length) {
    console.log(`✔ Gizli bilgi taraması temiz (${label}).`);
    return true;
  }
  console.error(`✖ Gizli bilgi taraması: ${findings.length} bulgu (${label}). Yayın/commit DURDURULDU.`);
  for (const f of findings) console.error(`  - ${f.file}${f.line ? ':' + f.line : ''}  [${f.rule}]  ${f.sample}`);
  console.error('  Değeri kaynaktan kaldırın, server/.env veya barındırma panelinin gizli değişkenlerine taşıyın.');
  console.error('  Daha önce paylaşıldıysa anahtarı Supabase/Google panelinden HEMEN yenileyin (rotate).');
  return false;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let files;
  let label;
  let dist = false;
  if (args[0] === '--dist') {
    dist = true;
    files = (args.length > 1 ? args.slice(1) : ['dist', 'dist-share', 'release']).map((p) => resolve(ROOT, p));
    label = 'derleme çıktıları';
  } else if (args[0] === '--history') {
    if (git(['rev-parse', '--git-dir']) === null) {
      console.log('ℹ Bu klasör bir git deposu değil; taranacak geçmiş yok. Depo oluşturduktan sonra yeniden çalıştırın.');
      process.exit(0);
    }
    process.exit(report(scanHistory(), 'git geçmişi') ? 0 : 1);
  } else if (args[0] === '--staged') {
    files = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR']) ?? [];
    label = 'commit';
  } else {
    files = repoFiles();
    label = 'depo';
  }
  process.exit(report(scanFiles(files, { dist }), label) ? 0 : 1);
}
