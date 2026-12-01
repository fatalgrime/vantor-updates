export type GreetingPeriod = "morning" | "afternoon" | "evening";

export function localGreetingDay(date: Date) {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
  );
}

export function greetingPeriod(date: Date): GreetingPeriod {
  const hour = date.getHours();
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

export function nextLocalMidnight(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const timeIcons = { morning: "☀️", afternoon: "🌤️", evening: "🌙" };

export function dailyAdminGreeting(
  accountId: string,
  username: string,
  date: Date,
  period?: GreetingPeriod,
) {
  const choices = [
    { icon: "👋", text: `Hello there, ${username}!` },
    { icon: "✨", text: `Welcome back, ${username}!` },
    { icon: "⭐", text: `Today is a great day to shine, ${username}!` },
    { icon: "🍪", text: `Here’s a cookie, ${username}!` },
    { icon: "👋", text: `Have a great ${weekday.format(date)}, ${username}!` },
    period
      ? { icon: timeIcons[period], text: `Good ${period}, ${username}!` }
      : { icon: "👋", text: `Glad you’re here, ${username}!` },
    { icon: "🚀", text: `Ready to make today productive, ${username}?` },
    { icon: "✨", text: `Let’s make today a great day, ${username}!` },
  ];
  let seed = 0;
  for (const character of accountId)
    seed = (Math.imul(seed, 31) + character.charCodeAt(0)) >>> 0;
  const index = (localGreetingDay(date) + seed) % choices.length;
  return choices[(index + choices.length) % choices.length];
}
