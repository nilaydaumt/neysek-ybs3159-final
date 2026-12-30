import test from 'node:test';
import assert from 'node:assert/strict';
import { fold, canSearch, csvText, rankGroups, budgetByGroup } from '../src/features/enterprise.js';
test('Türkçe aramada aksan ve noktasız ı', () => assert.equal(fold(' ÖĞRENCİ Işık '), 'ogrenci isik'));
test('Genel aramada rol sınırları', () => {
  assert.ok(canSearch('manager', 'TicketID'));
  assert.ok(!canSearch('marketing', 'TicketID'));
  assert.ok(!canSearch('service', 'CampaignID'));
  assert.ok(!canSearch('unknown', 'CustomerID'));
});
test('CSV tırnak ve formül koruması', () =>
  assert.equal(
    csvText([{ label: 'Ad', render: (x) => x }], ['=A1', 'a";b']),
    '\uFEFF"Ad"\r\n"\'=A1"\r\n"a"";b"',
  ));
test('Grup sıralaması boş alanları dışlar', () =>
  assert.deepEqual(
    rankGroups([{ k: 1 }, { k: 2 }, {}, { k: 2 }], 'k').map(([k]) => k),
    [2, 1],
  ));
test('Bütçe oranında yalnız tam kayıtlar kullanılır', () => {
  const rows = [-2, 0, 5].map((remainingKurus, i) => ({
    CustomerType: 'Öğrenci',
    spend: { complete: i < 2, remainingKurus },
  }));
  assert.equal(budgetByGroup(rows)[0].rate, 0.5);
});
