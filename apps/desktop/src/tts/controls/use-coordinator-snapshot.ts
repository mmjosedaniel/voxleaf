import { useCallback, useSyncExternalStore } from "react";

export function useCoordinatorSnapshot<Snapshot>(source: {
  subscribe(listener: () => void): () => void;
  observe(): Snapshot;
}): Snapshot {
  const subscribe = useCallback(
    (listener: () => void) => source.subscribe(listener),
    [source],
  );
  const observe = useCallback(() => source.observe(), [source]);
  return useSyncExternalStore(subscribe, observe, observe);
}
