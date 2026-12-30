import { businessCustomerType } from './businessRules.js';
import { dateOf, epoch } from './crmDates.js';
import { customerActivity, partnerActivity } from './crmMetrics.js';

export function campaignSegmentAt(campaign, customer, eventDate, validPlans, allPlans, partnerHistory) {
  const segment = campaign.TargetSegment;
  if (segment === 'All') return true;
  const at = epoch(eventDate);
  const day = dateOf(eventDate);
  if (customer.CustomerType === businessCustomerType) {
    const history = partnerHistory.filter(({ EventDate }) => epoch(EventDate) < at);
    const activity = partnerActivity(history, day);
    return { Potential: activity.stage === 'Potential', Listed: activity.stage === 'Listed', AtRisk: activity.atRisk }[segment];
  }
  const existed = ({ CreatedAt, PlanDate }) => epoch(CreatedAt) < at && PlanDate <= day;
  const allEarlierPlans = allPlans.filter(existed);
  if (allEarlierPlans.some(({ UpdatedAt }) => epoch(UpdatedAt) >= at)) return null;
  const earlierPlans = validPlans.filter(existed);
  const activity = customerActivity(customer.CustomerType, earlierPlans, day);
  return { ActivationPending: activity.activationPending, Existing: !activity.activationPending, AtRisk: activity.atRisk }[segment];
}
