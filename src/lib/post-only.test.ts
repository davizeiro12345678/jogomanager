import { expect, it } from "vitest";
import { rejectNonPost } from "./post-only";

it("rejects read requests without serving the game or caching the response", () => {
  const response = rejectNonPost();
  expect(response.status).toBe(405);
  expect(response.headers.get("Allow")).toBe("POST");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(response.body).toBeNull();
});
