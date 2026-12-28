import assert from "node:assert/strict";
import { test } from "node:test";
import { athleteCompletion, completionPercent, roleCompletion } from "./completion.ts";

test("role completion counts filled fields, including zero and lists", () => {
  const items = roleCompletion(["fullName", "experienceYears", "interests", "location"], { fullName: "Asha", experienceYears: 0, interests: [], location: "  " });
  assert.deepEqual(items.map((item) => item.done), [true, true, false, false]);
  assert.equal(completionPercent(items), 50);
});

test("athlete completion handles an empty and a full profile", () => {
  assert.equal(completionPercent(athleteCompletion({}, null, 0)), 0);
  const profile = { full_name: "A", date_of_birth: "2000-01-01", gender: "male", nationality: "Indian", country: "India", city: "Pune", email: "a@b.co", profile_photo_path: "x", short_bio: "Hi" };
  assert.equal(completionPercent(athleteCompletion(profile, { primary_sport: "Football", skill_level: "amateur" }, 1)), 100);
});

test("no items is zero, not NaN", () => assert.equal(completionPercent([]), 0));
