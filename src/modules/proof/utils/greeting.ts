export type GreetingKey =
  | 'common.greeting.morning'
  | 'common.greeting.afternoon'
  | 'common.greeting.evening'

export function getGreetingKey(hour: number = new Date().getHours()): GreetingKey {
  if (hour < 12) return 'common.greeting.morning'
  if (hour < 17) return 'common.greeting.afternoon'
  return 'common.greeting.evening'
}
