import { MarketingCampaigns } from './MarketingCampaigns';
import { SupportTickets } from './SupportTickets';
import { Meals } from './Meals';
import { AnalyticsProfile } from './AnalyticsProfile';
export function ModulePage(props) {
  const Screen = {
    MealPlans: Meals,
    Marketing: MarketingCampaigns,
    Service: SupportTickets,
    Analytics: AnalyticsProfile,
  }[props.module.id];
  return (
    <>
      <h1>{props.module.title}</h1>
      <Screen {...props} />
    </>
  );
}
