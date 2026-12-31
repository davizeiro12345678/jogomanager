/** A set that never arrives must not hold the picture forever. */
export const SET_WAIT_MS = 6000;

/** Opens once the selected set is in the scene, so its materials can be prepared. */
export function createSetGate(waitMs = SET_WAIT_MS) {
  let open!: () => void;
  const settled = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, waitMs);
    open = () => {
      clearTimeout(timer);
      resolve();
    };
  });
  return { open, settled };
}
