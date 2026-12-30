import { generateSyntheticData } from './generateSyntheticData.js';
import { validateCrmData } from './validateCrmData.js';

const data = generateSyntheticData();
export const initialDataValidation = validateCrmData(data, { initialSnapshot: true });
// Imported modules read the same baseline. User changes must be applied to a separate snapshot.
const freezeData = (source) => Object.freeze(Object.fromEntries(
  Object.entries(source).map(([table, rows]) => [
    table, Object.freeze(rows.map((row) => Object.freeze(row))),
  ]),
));
export const initialCrmData = freezeData(data);
export const crmData = initialDataValidation.ok && initialDataValidation.warnings.length === 0
  ? initialCrmData : freezeData(initialDataValidation.validData);
