import assert from 'node:assert/strict';
import test from 'node:test';
import { crmData } from '../src/data/crmData.js';
import { createSupportRepository, followUpStatus, supportReference, ticketRowsForKpis } from '../src/data/supportRepository.js';
import { validateCrmData } from '../src/data/validateCrmData.js';
import { calculateOverview, createOverviewSource } from '../src/analytics/overview.js';

function memoryStorage() {
  const items = new Map();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
}
const edit = (row, changes) => ({ ...row, ResolutionNotes: row.ResolutionNotes ?? '', ...changes });

test('120 original ticket IDs, relationships and factual statuses are preserved', () => {
  const records = createSupportRepository(memoryStorage()).getSnapshot();
  assert.equal(records.length, 120);
  assert.equal(new Set(records.map(({ Description }) => Description)).size, 120);
  records.forEach((row, index) => {
    const original = crmData.Tickets[index];
    for (const key of ['TicketID', 'CustomerID', 'RelatedProductID', 'RelatedMealPlanID', 'Category', 'CreatedAt', 'Status', 'Priority', 'ResolvedAt']) {
      assert.equal(row[key], original[key]);
    }
    assert.equal(Boolean(row.ResolutionNotes), row.Status === 'Resolved');
    assert(row.ActionNotes && row.Assignee && row.FollowUpDate >= row.CreatedAt.slice(0, 10));
  });
});

test('follow-ups can be added, changed and removed, and storage and permissions are enforced', () => {
  const storage = memoryStorage();
  const repository = createSupportRepository(storage);
  const row = repository.getSnapshot().find(({ Status }) => Status === 'Open');
  const current = (repo = repository) => repo.getSnapshot().find(({ TicketID }) => TicketID === row.TicketID);
  assert.throws(() => repository.save(row.TicketID, edit(row, { FollowUpDate: '2026-12-31' }), 'manager'));
  assert.throws(() => repository.save(row.TicketID, edit(row, { FollowUpDate: '2027-02-30' }), 'manager'));
  assert.throws(() => repository.save(row.TicketID, edit(row, {}), 'marketing'));
  repository.save(row.TicketID, edit(row, { FollowUpDate: '' }), 'service');
  assert.equal(followUpStatus(current()), 'Takip planlanmadı');
  repository.save(row.TicketID, edit(current(), { FollowUpDate: '2027-11-02' }), 'service');
  assert.equal(followUpStatus(current(createSupportRepository(storage))), 'Yaklaşıyor');
  assert.equal(followUpStatus(current(), '2027-11-03'), 'Gecikti');
  assert.throws(() => repository.save(row.TicketID, edit(row, {}), 'manager', { ...row, FollowUpDate: '' }), /başka/);
  repository.save(row.TicketID, edit(current(), { FollowUpDate: '2027-11-03' }), 'service');
  assert.equal(current().FollowUpDate, '2027-11-03');
});

test('closing and reopening update the two support KPIs while keeping other KPI definitions and data intact', () => {
  const repository = createSupportRepository(memoryStorage());
  const initial = repository.getSnapshot().find(({ Status }) => Status === 'Open');
  const get = () => repository.getSnapshot().find(({ TicketID }) => TicketID === initial.TicketID);
  const data = () => ({ ...crmData, Tickets: ticketRowsForKpis(repository.getSnapshot()) });
  const report = () => calculateOverview(createOverviewSource(data())).kpis;
  const before = report();
  assert.throws(() => repository.save(initial.TicketID, edit(initial, { Status: 'Resolved' }), 'manager'));
  repository.save(initial.TicketID, edit(initial, { Status: 'Resolved', ResolutionNotes: 'Kontrol tamamlandı.' }), 'manager');
  assert(get().ResolvedAt.startsWith(supportReference));
  assert.equal(followUpStatus(get()), 'Tamamlandı');
  assert.equal(validateCrmData(data()).ok, true);
  const after = report();
  assert.equal(after.open.value, before.open.value - 1);
  assert.equal(after.resolution.denominator, before.resolution.denominator + 1);
  for (const key of Object.keys(before).filter((key) => !['open', 'resolution'].includes(key))) assert.deepEqual(after[key], before[key]);
  repository.save(initial.TicketID, edit(get(), { Status: 'InProgress' }), 'manager');
  assert.equal(get().ResolutionNotes, null);
  assert.equal(get().ResolvedAt, null);
  assert.equal(report().resolution.denominator, before.resolution.denominator);
});
