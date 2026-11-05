import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), insert: vi.fn(), delete: vi.fn(), eq: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: mocks.getUser }, from: mocks.from } }));
import { interactionKey, interactionKinds, setBookInteraction } from "@/lib/book-interactions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "reader-a" } }, error: null });
  mocks.insert.mockResolvedValue({ error: null });
  const chain = { eq: mocks.eq, then: (resolve: (value: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve) };
  mocks.eq.mockReturnValue(chain);
  mocks.delete.mockReturnValue(chain);
  mocks.from.mockReturnValue({ insert: mocks.insert, delete: mocks.delete });
});

describe("Reader interactions", () => {
  it.each(interactionKinds)("adds one explicit %s choice for the current reader", async (kind) => {
    await setBookInteraction("reader-a", "book-a", kind, true);
    expect(mocks.insert).toHaveBeenCalledExactlyOnceWith({ user_id: "reader-a", book_id: "book-a", kind });
  });
  it.each(interactionKinds)("removes only the current reader's %s for this book", async (kind) => {
    await setBookInteraction("reader-a", "book-a", kind, false);
    expect(mocks.delete).toHaveBeenCalledTimes(1);
    expect(mocks.eq.mock.calls).toEqual([["user_id", "reader-a"], ["book_id", "book-a"], ["kind", kind]]);
  });
  it("does not write when signed out", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(setBookInteraction("reader-a", "book-a", "like", true)).rejects.toThrow();
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("does not write as another reader", async () => {
    await expect(setBookInteraction("reader-b", "book-a", "love", true)).rejects.toThrow();
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("treats database duplicate rejection as an idempotent add", async () => {
    mocks.insert.mockResolvedValue({ error: { code: "23505" } });
    await expect(setBookInteraction("reader-a", "book-a", "favorite", true)).resolves.toBeUndefined();
    expect(mocks.insert).toHaveBeenCalledTimes(1);
  });
  it("keeps each reader's cached choices separate", () => {
    expect(interactionKey("reader-a", "book-a")).not.toEqual(interactionKey("reader-b", "book-a"));
    expect(interactionKey(undefined, "book-a")).not.toEqual(interactionKey("reader-a", "book-a"));
  });
  it("surfaces permission failures rather than claiming a saved choice", async () => {
    mocks.insert.mockResolvedValue({ error: { code: "42501" } });
    await expect(setBookInteraction("reader-a", "book-a", "like", true)).rejects.toEqual({ code: "42501" });
  });
});