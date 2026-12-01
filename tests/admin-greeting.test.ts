import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dailyAdminGreeting,
  greetingPeriod,
  localGreetingDay,
  nextLocalMidnight,
} from "../lib/admin-greeting";

test("keeps the daily greeting stable and rotates without repeating the previous day", () => {
  const account = "staff-greeting-fixture";
  let previous: string | undefined;
  for (let day = 24; day < 40; day++) {
    const early = new Date(2026, 10, day, 8);
    const later = new Date(2026, 10, day, 20);
    const greeting = dailyAdminGreeting(account, "maya", early, "morning");
    assert.equal(localGreetingDay(early), localGreetingDay(later));
    assert.deepEqual(
      dailyAdminGreeting(account, "maya", later, "morning"),
      greeting,
    );
    assert.notEqual(greeting.text, previous);
    assert.match(greeting.text, /maya/);
    previous = greeting.text;
  }
});

test("uses local weekday, time-of-day buckets, and the next local midnight", () => {
  const morning = new Date(2026, 10, 30, 9);
  const evening = new Date(2026, 10, 30, 19);
  assert.equal(greetingPeriod(morning), "morning");
  assert.equal(greetingPeriod(new Date(2026, 10, 30, 12)), "afternoon");
  assert.equal(greetingPeriod(evening), "evening");
  assert.equal(
    nextLocalMidnight(evening).getTime(),
    new Date(2026, 11, 1).getTime(),
  );
  assert.equal(
    localGreetingDay(nextLocalMidnight(evening)) - localGreetingDay(evening),
    1,
  );
  const choices = Array.from(
    { length: 8 },
    (_, index) =>
      dailyAdminGreeting(String(index), "maya", morning, "morning").text,
  );
  assert.ok(choices.includes("Have a great Monday, maya!"));
  assert.ok(choices.includes("Good morning, maya!"));
});
