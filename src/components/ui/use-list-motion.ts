import { useCallback } from "react";

import { listChanges, type Place } from "./list-changes";
import { isStill, motionEase, motionTime } from "./motion-time";

const place = (item: HTMLElement): Place => ({
  x: item.offsetLeft,
  y: item.offsetTop,
  width: item.offsetWidth,
  height: item.offsetHeight,
});

function watch(list: HTMLElement) {
  if (getComputedStyle(list).position === "static") list.style.position = "relative";
  /** Items React has already let go of, kept on screen only while they fade. */
  const leaving = new WeakSet<Node>();
  const sliding = new WeakMap<HTMLElement, Animation>();
  const measure = () =>
    new Map(
      [...list.children]
        .filter((item) => item instanceof HTMLElement && !leaving.has(item))
        .map((item) => [item as HTMLElement, place(item as HTMLElement)]),
    );
  let before = measure();

  const fadeOut = (item: HTMLElement, from: Place, next: Node | null) => {
    // A row cannot leave its table without losing its columns.
    if (item instanceof HTMLTableRowElement) return;
    leaving.add(item);
    item.inert = true;
    item.setAttribute("aria-hidden", "true");
    Object.assign(item.style, {
      position: "absolute",
      margin: "0",
      left: `${from.x}px`,
      top: `${from.y}px`,
      width: `${from.width}px`,
      height: `${from.height}px`,
    });
    list.insertBefore(item, next?.parentNode === list ? next : null);
    const exit = item.animate([{}, { opacity: 0 }], {
      duration: motionTime("exit"),
      easing: motionEase(),
      fill: "forwards",
    });
    exit.onfinish = exit.oncancel = () => item.remove();
  };

  const slide = (item: HTMLElement, x: number, y: number) => {
    // Interrupted halfway, it goes on from where it is seen, not from the start.
    const last = sliding.get(item);
    if (last?.playState === "running") {
      const seen = new DOMMatrixReadOnly(getComputedStyle(item).transform);
      x += seen.e;
      y += seen.f;
    }
    last?.cancel();
    sliding.set(
      item,
      item.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], {
        duration: motionTime("enter"),
        easing: motionEase(),
      }),
    );
  };

  // An item that grows moves the others too, without any of them coming or going.
  const resize = new ResizeObserver(() => {
    before = measure();
  });
  for (const element of [list, ...before.keys()]) resize.observe(element);

  const changes = new MutationObserver((records) => {
    const own = ({ addedNodes, removedNodes }: MutationRecord) =>
      [...addedNodes, ...removedNodes].every((node) => leaving.has(node));
    if (records.every(own)) return;
    const after = measure();
    const { left, arrived, moved } = listChanges(before, after);
    const last = before;
    before = after;
    for (const item of last.keys()) if (!after.has(item)) resize.unobserve(item);
    for (const item of after.keys()) if (!last.has(item)) resize.observe(item);
    if (isStill()) return;
    for (const { item, x, y } of moved) slide(item, x, y);
    for (const item of arrived)
      item.animate([{ opacity: 0, transform: "translateY(0.5rem)" }, {}], {
        duration: motionTime("enter"),
        easing: motionEase(),
      });
    // Backwards, so that each one finds its old neighbour already in place.
    for (const { removedNodes, nextSibling } of [...records].reverse())
      for (const node of removedNodes)
        if (left.includes(node as HTMLElement) && !node.parentNode)
          fadeOut(node as HTMLElement, last.get(node as HTMLElement)!, nextSibling);
  });
  changes.observe(list, { childList: true });
  return () => {
    changes.disconnect();
    resize.disconnect();
  };
}

/**
 * Makes a list explain its changes: an item that arrives fades in, one that
 * leaves fades out where it was, and the others slide into the new order.
 * Give the ref to the element whose children are the items, each with a stable
 * `key`, and space them with `gap`:
 *
 *   const list = useListMotion<HTMLUListElement>();
 *   <ul ref={list} className="grid gap-2">{offers.map(…)}</ul>
 *
 * The items are in the page, and out of it, at the very moment they are in the
 * data: what fades is already out of reach of the pointer, the keyboard and the
 * screen reader, so a second press never lands on something that is gone.
 */
export function useListMotion<Element extends HTMLElement>() {
  return useCallback((list: Element | null) => (list ? watch(list) : undefined), []);
}
