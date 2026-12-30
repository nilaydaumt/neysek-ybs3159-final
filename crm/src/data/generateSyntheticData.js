import { simulation } from '../domain/simulation.js';
import { createEmptyCrmData } from './schema.js';
import { generateActivityRecords, generateCampaigns } from './synthetic/events.js';
import { generateConsents, generatePartnerHistory, generatePeople } from './synthetic/people.js';
import { generatePlans } from './synthetic/plans.js';
import { seededRandom } from './synthetic/random.js';

export function generateSyntheticData(seed = simulation.seed) {
  const data = createEmptyCrmData();
  const random = seededRandom(seed);
  generatePeople(data, random);
  generateCampaigns(data, random);
  generateConsents(data, random);
  generatePartnerHistory(data, random);
  generatePlans(data, random);
  generateActivityRecords(data, random);
  return data;
}
