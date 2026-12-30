export function fold(text) {
  return String(text ?? '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .replaceAll('ı', 'i')
    .trim();
}
export function canSearch(role, key) {
  return (
    {
      manager: ['CustomerID', 'PartnerID', 'MealPlanID', 'TicketID', 'CampaignID'],
      service: ['CustomerID', 'PartnerID', 'MealPlanID', 'TicketID'],
      marketing: ['CustomerID', 'PartnerID', 'CampaignID'],
    }[role]?.includes(key) ?? false
  );
}
export function csvText(columns, records) {
  function safe(value) {
    const text = String(value ?? '');
    const formula = /^\s*[=+@-]/.test(text) && !/^[-+]?[0-9.,]+$/.test(text);
    return '"' + (formula ? "'" : '') + text.replaceAll('"', '""') + '"';
  }
  return (
    '\uFEFF' +
    [columns.map((c) => c.label), ...records.map((r) => columns.map((c) => c.render(r)))]
      .map((row) => row.map(safe).join(';'))
      .join('\r\n')
  );
}
export function rankGroups(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    const name = row[key];
    if (name != null) {
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(row);
    }
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length);
}
export function budgetByGroup(rows) {
  return rankGroups(
    rows.filter((p) => p.spend?.complete),
    'CustomerType',
  )
    .map(([type, plans]) => ({
      type,
      plans,
      rate: plans.filter((p) => p.spend.remainingKurus >= 0).length / plans.length,
    }))
    .sort((a, b) => a.rate - b.rate);
}
