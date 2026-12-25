import { useFrame } from "@react-three/fiber";
import { useContext, useLayoutEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import {
  batchStaticStadium,
  createStaticStadiumObserver,
  type StaticStadiumBatch,
} from "@/game/static-stadium-batch";
import type { CensusBucket } from "@/game/scene-census";
import {
  hasPendingStaticBatches,
  markStaticBatchPending,
  notifyStaticBatchCommit,
  StaticBatchOwner,
} from "./static-batch-context";

/** Stagger StaticBatch commits to at most 1 per animation frame so Floodlights,
 * Roof, Banners, Props, Scoreboard and Goals never pile into one longTask. */
const seenInFrame = new Set<object>();
let lastRenderFrame = -1;
let committedInFrame = false;

function beginFrameCheck(token: object, renderFrame: number | undefined): void {
  if (renderFrame !== undefined && renderFrame !== lastRenderFrame) {
    lastRenderFrame = renderFrame;
    seenInFrame.clear();
    committedInFrame = false;
  } else if (seenInFrame.has(token)) {
    seenInFrame.clear();
    committedInFrame = false;
  }
  seenInFrame.add(token);
}

/** Wait for descendant geometry and observable state to settle after R3F
 * commits. A changed source revision first restores the source meshes, then
 * requires another stable window before a replacement batch can commit. */
export function StaticBatch({
  children,
  signature,
  enabled = true,
  bucket,
  shadows,
  dress,
  immutable = false,
}: {
  children: ReactNode;
  signature?: string | number;
  enabled?: boolean;
  bucket?: CensusBucket;
  shadows?: boolean;
  /** Patch for the merged materials; must not change while mounted. */
  dress?: ((material: THREE.Material) => void) | undefined;
  /** All source mutations must be represented by signature. */
  immutable?: boolean;
}) {
  const parentOwns = useContext(StaticBatchOwner);
  const active = enabled && !parentOwns;
  const root = useRef<THREE.Group>(null);
  const frameToken = useRef({});
  const pending = useRef(true);
  const settled = useRef({ revision: "", frames: 0 });
  const dynamicSources = useRef(new Set<THREE.Mesh>());
  const cleanup = useRef<StaticStadiumBatch | null>(null);
  const observer = useRef<ReturnType<typeof createStaticStadiumObserver> | undefined>(undefined);

  useLayoutEffect(() => {
    pending.current = true;
    settled.current = { revision: "", frames: 0 };
    dynamicSources.current.clear();
    const token = frameToken.current;
    markStaticBatchPending(token, active);
    return () => {
      markStaticBatchPending(token, false);
      seenInFrame.delete(token);
      if (seenInFrame.size === 0) committedInFrame = false;
      cleanup.current?.();
      cleanup.current = null;
      observer.current?.dispose();
      observer.current = undefined;
    };
  }, [signature, active, bucket, shadows, immutable]);

  useFrame((frameState) => {
    beginFrameCheck(
      frameToken.current,
      (frameState as { gl?: { info?: { render?: { frame?: number } } } } | undefined)?.gl?.info
        ?.render?.frame,
    );
    const currentRoot = root.current;
    if (!currentRoot) return;
    if (!active || (immutable && !pending.current)) return;

    const currentBatch = cleanup.current;
    const observation = (observer.current ??= createStaticStadiumObserver(currentRoot));
    let state = observation.read({
      exclude: dynamicSources.current,
    });
    if (currentBatch && !currentBatch.isCurrent(state.revision)) {
      // Detect source churn before cleanup restores source visibility. The
      // changed source is then excluded from the replacement static batch.
      for (const mesh of currentBatch.changedSources()) dynamicSources.current.add(mesh);
      currentBatch();
      cleanup.current = null;
      pending.current = true;
      markStaticBatchPending(frameToken.current, true);
      settled.current = { revision: "", frames: 0 };
      // Cleanup restored source visibility and changed the exclusion set.
      // Only this transition needs a fresh capture in the same frame.
      state = observation.read({ exclude: dynamicSources.current });
    }

    if (pending.current) {
      if (!state.sourceCount) return;
      const stable = settled.current;
      stable.frames = state.revision === stable.revision ? stable.frames + 1 : 0;
      stable.revision = state.revision;
      if (stable.frames >= 2 && committedInFrame) {
        (frameState as { invalidate?: () => void } | undefined)?.invalidate?.();
      } else if (stable.frames >= 2 && !committedInFrame) {
        committedInFrame = true;
        const next = batchStaticStadium(currentRoot, {
          ...(bucket ? { bucket } : {}),
          ...(shadows === undefined ? {} : { shadows }),
          ...(dress ? { dress } : {}),
          exclude: dynamicSources.current,
          mergeFinishes: true,
        });
        cleanup.current = next;
        pending.current = false;
        markStaticBatchPending(frameToken.current, false);
        if (immutable) {
          observation.dispose();
          observer.current = undefined;
        }
        notifyStaticBatchCommit();
      }
    }
    cleanup.current?.hideSources();
  }, -90);

  return (
    <StaticBatchOwner.Provider value={parentOwns || active}>
      <group ref={root}>{children}</group>
    </StaticBatchOwner.Provider>
  );
}
