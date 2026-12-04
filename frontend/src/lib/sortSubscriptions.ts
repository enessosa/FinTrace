import type { Subscription } from '../api/subscriptions'

export type SubscriptionSort = 'cost' | 'name'
export type SubscriptionFilter = 'active' | 'all'

export function visibleSubscriptions(
  list: Subscription[],
  filter: SubscriptionFilter,
  sort: SubscriptionSort,
): Subscription[] {
  return list
    .filter((s) => filter === 'all' || s.active)
    .slice()
    .sort((a, b) =>
      sort === 'cost' ? b.yearlyCost - a.yearlyCost || a.name.localeCompare(b.name) : a.name.localeCompare(b.name, 'de'),
    )
}
