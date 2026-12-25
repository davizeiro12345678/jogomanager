import { describe, expect, it } from "vitest";

import { listChanges, type Place } from "./list-changes";

const picture = (items: string) =>
  new Map<string, Place>(
    [...items].map((item, row) => [item, { x: 0, y: row * 50, width: 300, height: 44 }]),
  );
const names = ({ left, arrived, moved }: ReturnType<typeof listChanges<string>>) => ({
  left: left.join(""),
  arrived: arrived.join(""),
  moved: moved.map(({ item, y }) => `${item}${y}`).join(" "),
});

describe("listChanges", () => {
  it("one item leaves: the ones below slide up from where they were", () => {
    expect(names(listChanges(picture("abcd"), picture("acd")))).toEqual({
      left: "b",
      arrived: "",
      moved: "c50 d50",
    });
  });
  it("one item arrives on top: the others slide down", () => {
    expect(names(listChanges(picture("ab"), picture("nab")))).toEqual({
      left: "",
      arrived: "n",
      moved: "a-50 b-50",
    });
  });
  it("a new order moves the items and nobody comes or goes", () => {
    expect(names(listChanges(picture("abc"), picture("cba")))).toEqual({
      left: "",
      arrived: "",
      moved: "c100 a-100",
    });
  });
  it("the first item of an empty list arrives", () => {
    expect(names(listChanges(picture(""), picture("a"))).arrived).toBe("a");
  });

  const nothing = { left: "", arrived: "", moved: "" };
  it("explains nothing when the list is filled for the first time", () => {
    expect(names(listChanges(picture(""), picture("abc")))).toEqual(nothing);
  });
  it("explains nothing when a filter exchanges the list", () => {
    expect(names(listChanges(picture("abcdefghijk"), picture("k")))).toEqual(nothing);
  });
  it("explains nothing in a list too long to be followed", () => {
    const long = new Map(
      Array.from({ length: 150 }, (_, row) => [row, { x: 0, y: row, width: 1, height: 1 }]),
    );
    const without = new Map([...long].slice(1).map(([row, at]) => [row, { ...at, y: at.y - 1 }]));
    expect(listChanges(long, without)).toEqual({ left: [], arrived: [], moved: [] });
  });
});
