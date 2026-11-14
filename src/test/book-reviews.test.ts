import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { ratingSchema, reviewSchema, ratingAverage } from "@/lib/book-reviews";
describe("Phase 4 feedback rules", () => {
  it("accepts 1 through 5 whole stars", () => { for (const score of [1,2,3,4,5]) expect(ratingSchema.parse(score)).toBe(score); });
  it("rejects invalid rating bounds and fractions", () => { for (const score of [0,6,2.5]) expect(ratingSchema.safeParse(score).success).toBe(false); });
  it("requires at least 10 trimmed characters", () => { expect(reviewSchema.safeParse("a".repeat(9)).success).toBe(false); expect(reviewSchema.parse("  " + "a".repeat(10) + "  ")).toBe("a".repeat(10)); });
  it("allows up to 2000 characters", () => { expect(reviewSchema.safeParse("a".repeat(2000)).success).toBe(true); expect(reviewSchema.safeParse("a".repeat(2001)).success).toBe(false); });
  it("counts Unicode characters consistently with database", () => { expect(reviewSchema.safeParse("😀".repeat(2000)).success).toBe(true); expect(reviewSchema.safeParse("😀".repeat(2001)).success).toBe(false); });
  it("calculates the unrounded mean and handles no ratings", () => { expect(ratingAverage([1,5,5])).toBe(11/3); expect(ratingAverage([])).toBeNull(); });
});