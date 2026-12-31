type Listener = (planned: boolean) => void

const listeners = new Set<Listener>()

/** Tells listeners that tasks were saved on the server; `planned` is true for new tasks. */
export function announceTasksChanged(planned = false) {
  listeners.forEach((listener) => listener(planned))
}

const outsideListeners = new Set<() => void>()

/** A task was changed from outside the open page, such as from a notification, so its list has to be read again. */
export function announceTasksChangedOutside() {
  outsideListeners.forEach((listener) => listener())
}

export function onTasksChangedOutside(listener: () => void) {
  outsideListeners.add(listener)
  return () => { outsideListeners.delete(listener) }
}

export function onTasksChanged(listener: Listener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
