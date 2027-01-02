import { use, useSyncExternalStore } from 'react'
import { JournalOwnerContext } from '../journals/offline'
import type { MomentDay } from './api'
import { waitingMoments, watchWaiting } from './outbox'

/** This account's moments that are not in `days` yet, in the order they were saved. */
export function useWaiting(days: MomentDay[] = []) {
  const owner = use(JournalOwnerContext)
  return useSyncExternalStore(watchWaiting, waitingMoments).filter((moment) => moment.owner === owner
    && !(moment.savedId && days.some((day) => day.images.some((image) => image.id === moment.savedId))))
}
