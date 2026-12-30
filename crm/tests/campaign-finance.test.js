import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateCampaignFinance, parseCampaignAmount } from '../src/domain/campaignFinance.js';
import { createCampaignFinanceRepository } from '../src/data/campaignFinanceRepository.js';
import { crmData } from '../src/data/crmData.js';
import { createSupportRepository } from '../src/data/supportRepository.js';

const storage = () => {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};

test('campaign financial formulas, zero cost, absent amounts and exact kuruş parsing', () => {
  for (const [cost, returns, net, roi, status] of [
    [500000, 800000, 300000, .6, 'Kârlı'],
    [500000, 300000, -200000, -.4, 'Zararlı'],
    [500000, 500000, 0, 0, 'Başabaş'],
    [0, 800000, 800000, null, 'Kârlı'],
    [null, 800000, null, null, 'Hesaplanamadı'],
    [500000, null, null, null, 'Hesaplanamadı'],
  ]) assert.deepEqual(calculateCampaignFinance(cost, returns), { NetKurus: net, Roi: roi, FinanceStatus: status });
  assert.equal(parseCampaignAmount('999999999,99'), 99_999_999_999);
  assert.equal(parseCampaignAmount('1,01'), 101);
  assert.equal(parseCampaignAmount('0'), 0);
  assert.equal(parseCampaignAmount(' '), null);
  for (const input of ['-1', 'NaN', 'Infinity', '1e3', '1,123', '5.000,10', '1000000000', null]) {
    assert.throws(() => parseCampaignAmount(input));
  }
  assert.throws(() => calculateCampaignFinance(-1, 100));
});

test('six scenario projections keep campaign identity, target, period and original relations', () => {
  const rows = createCampaignFinanceRepository(storage()).getSnapshot();
  assert.equal(rows.length, 6);
  assert.equal(new Set(rows.map(({ CampaignID }) => CampaignID)).size, 6);
  rows.forEach((row, index) => {
    for (const [key, value] of Object.entries(crmData.Campaigns[index])) assert.equal(row[key], value);
    const { setup, daily, delivery, attributed } = row.scenarioAssumptions;
    assert.equal(row.CostKurus, setup + row.days * daily + row.delivered * delivery);
    assert.equal(row.ReturnKurus, row.subsequent * attributed);
    assert(row.reason && row.subsequent <= row.delivered);
  });
  assert(crmData.CampaignEvents.every((event) => rows.some((row) => row.CampaignID === event.CampaignID)));
});

test('manager editing persists, rejects conflicts and leaves support data and other campaigns intact', () => {
  const store = storage();
  const repository = createCampaignFinanceRepository(store);
  const [first, other] = repository.getSnapshot();
  const support = createSupportRepository(store).getSnapshot();
  const values = { cost: '5000', returns: '8000' };
  assert.throws(() => repository.save(first.CampaignID, values, 'marketing'));
  assert.throws(() => repository.save('invalid', values, 'manager'));
  repository.save(first.CampaignID, values, 'manager', first);
  const [current, nextOther] = createCampaignFinanceRepository(store).getSnapshot();
  assert.equal(current.NetKurus, 300000);
  assert.equal(current.Roi, .6);
  assert.deepEqual(nextOther, other);
  assert.deepEqual(createSupportRepository(store).getSnapshot(), support);
  assert.throws(() => repository.save(first.CampaignID, values, 'manager', first), /başka/);
  repository.save(first.CampaignID, { cost: '', returns: '8000' }, 'manager', current);
  assert.equal(repository.getSnapshot()[0].FinanceStatus, 'Hesaplanamadı');
});
