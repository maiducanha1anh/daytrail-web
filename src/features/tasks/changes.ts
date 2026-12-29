type Listener = (planned: boolean) => void

const listeners = new Set<Listener>()

/** Tells listeners that tasks were saved on the server; `planned` is true for new tasks. */
export function announceTasksChanged(planned = false) {
  listeners.forEach((listener) => listener(planned))
}

export function onTasksChanged(listener: Listener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
