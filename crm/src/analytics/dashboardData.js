import { crmData } from '../data/crmData.js';
import { groupBy, selectValidMealPlans } from '../domain/crmMetrics.js';
import { byId, createDataProfile } from './dataProfile.js';

export const validPlans = selectValidMealPlans(crmData);
export const profile = createDataProfile(crmData);
export const customerById = byId(crmData.Customers, 'CustomerID');
export const productById = byId(crmData.Products, 'ProductID');
export const plansByCustomer = groupBy(validPlans, ({ CustomerID }) => CustomerID);
export const itemsByPlan = groupBy(crmData.MealPlanItems, ({ MealPlanID }) => MealPlanID);
export const interactionsByPlan = groupBy(crmData.Interactions, ({ RelatedMealPlanID }) => RelatedMealPlanID);
export const ticketsByCustomer = groupBy(crmData.Tickets, ({ CustomerID }) => CustomerID);
export const historyByPartner = groupBy(crmData.PartnershipHistory, ({ PartnerID }) => PartnerID);
