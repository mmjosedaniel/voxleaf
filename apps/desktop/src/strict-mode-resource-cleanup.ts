import { useCallback, useEffect, useRef } from "react";

/**
 * React StrictMode immediately probes an effect with setup-cleanup-setup in
 * development. Deferring close by one microtask lets the second setup
 * supersede that probe while a real unmount still releases the resource.
 * Call the returned function to release the active resource before replacement.
 */
export function useStrictModeSafeResourceCleanup<
  Resource extends { readonly close: () => void | Promise<unknown> },
>(resource: Resource | undefined): () => void {
  const activeResource = useRef<Resource | undefined>(undefined);
  const generation = useRef(0);
  const closeActive = useCallback(() => {
    const current = activeResource.current;
    activeResource.current = undefined;
    void current?.close();
  }, []);

  useEffect(() => {
    const owner = generation.current + 1;
    generation.current = owner;
    if (activeResource.current !== resource) closeActive();
    activeResource.current = resource;

    return () => {
      queueMicrotask(() => {
        if (generation.current === owner) closeActive();
      });
    };
  }, [resource, closeActive]);
  return closeActive;
}
