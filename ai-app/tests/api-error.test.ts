/** Bağlantı hata mesajları: veritabanı kapalıyken kullanıcı doğru ve teknik ayrıntısız bir açıklama görür. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, apiErrorText } from '../src/data/providers/api';

test('veritabanına ulaşılamıyor / sunucu yok / yapılandırılmamış ayrı ayrı anlatılır', () => {
  assert.match(apiErrorText(new ApiError(503, 'catalog_unavailable')), /veritabanına şu an ulaşılamıyor/);
  assert.match(apiErrorText(new ApiError(503, 'not_configured')), /yapılandırılmamış/);
  assert.match(apiErrorText(new ApiError(0)), /sunucusuna ulaşılamadı/);
  assert.match(apiErrorText(new Error('x')), /sunucusuna ulaşılamadı/);
  assert.match(apiErrorText(new ApiError(500, 'internal')), /beklenmeyen/);
  for (const e of [new ApiError(503, 'catalog_unavailable'), new ApiError(0)]) assert.doesNotMatch(apiErrorText(e), /https?:|supabase|apikey/i);
});
