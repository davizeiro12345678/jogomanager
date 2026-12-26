import { setCareerCopyAside } from "@/lib/offline/copy-aside";
import {
  clearLocalCareerSyncBlock,
  isVersionedOutboxEntry,
  loadLocalCareer,
  queueSync,
  readCareerEpoch,
  readLocalCareerGeneration,
  readLocalCareerSyncBlock,
  readLocalCareerTombstone,
  readOutbox,
  listSnapshots,
  readLocalCareer,
  saveLocalCareer,
  withCareerLock,
  type LocalOwnerId,
} from "./offline/store";
import type { CareerState } from "@/game/types";

/**
 * The stored career cannot be opened: set it aside and give back the newest copy
 * that `open` accepts, or null. Nothing is written over the stored one here.
 */
export async function openOlderCareerCopy<T>(
  owner: LocalOwnerId,
  damaged: unknown,
  open: (copy: CareerState) => Promise<T | null>,
): Promise<T | null> {
  await setCareerCopyAside(damaged, "estragada", owner);
  const copies = (await listSnapshots(owner)).map((snapshot) => snapshot?.state);
  copies.push(readLocalCareer(owner) as CareerState);
  for (const copy of copies) {
    if (!copy) continue;
    const opened = await open(copy).catch(() => null);
    if (opened) return opened;
  }
  return null;
}

const notices = {
  otherTab: {
    pt: "A carreira mudou em outra aba. Ela foi aberta de novo; refaça a sua mudança.",
    en: "Your career changed in another tab. It was reloaded; make your change again.",
    es: "Tu carrera cambió en otra pestaña. Se volvió a abrir; repite tu cambio.",
  },
  recovered: {
    pt: "O último salvamento estava danificado. Abrimos a última cópia boa.",
    en: "The last save was damaged. The latest good copy was opened.",
    es: "La última partida guardada estaba dañada. Abrimos la última copia buena.",
  },
};

/** Said through the toaster the career screens already mount. */
export async function warnCareerCopy(notice: keyof typeof notices): Promise<void> {
  const { toast } = await import("sonner");
  const lang = typeof document === "undefined" ? "" : document.documentElement.lang.slice(0, 2);
  toast.warning(notices[notice][lang === "en" || lang === "es" ? lang : "pt"], { id: notice });
}

/**
 * Retry only the interrupted local-write barrier. Deletion, legacy queues and
 * generation conflicts require explicit reconciliation and never pass here.
 */
export async function recoverPendingCareerWrite({
  owner,
  epoch,
  isCurrent,
}: {
  owner: LocalOwnerId;
  epoch: number;
  isCurrent: () => boolean;
}): Promise<boolean> {
  const active = () => isCurrent() && readCareerEpoch(owner) === epoch;
  if (!active()) return false;
  try {
    const locked = await withCareerLock(
      owner,
      async () => {
        if (!active()) return false;
        const block = await readLocalCareerSyncBlock(owner);
        if (!active() || block?.reason !== "pending_save") return false;
        const generation = await readLocalCareerGeneration(owner);
        if (!active() || generation === null || generation !== block.generation) return false;
        const tombstone = await readLocalCareerTombstone(owner);
        if (!active() || tombstone) return false;
        const state = await loadLocalCareer(owner);
        if (!active() || !state) return false;
        const existing = await readOutbox(owner);
        if (
          !active() ||
          (existing && (!isVersionedOutboxEntry(existing) || existing.generation !== generation))
        )
          return false;
        const options = {
          lockHeld: true,
          expectedEpoch: epoch,
          generation,
          allowPendingBarrier: true,
        };
        if (!(await saveLocalCareer(state, "recuperação", owner, options)) || !active())
          return false;
        const queued = await queueSync(state, owner, options);
        if (!active() || !queued || !isVersionedOutboxEntry(queued)) return false;
        const confirmed = await readOutbox(owner);
        if (
          !active() ||
          !isVersionedOutboxEntry(confirmed) ||
          confirmed.revision !== queued.revision ||
          confirmed.generation !== generation
        )
          return false;
        return (
          (await clearLocalCareerSyncBlock(owner, { lockHeld: true, expectedEpoch: epoch })) &&
          active()
        );
      },
      epoch,
    );
    return locked.acquired && locked.value === true && active();
  } catch {
    return false;
  }
}
