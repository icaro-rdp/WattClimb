export interface PersistentStoreOptions<T extends string> {
  storageKey: string;
  parse: (raw: string | null) => T | null;
  getFallback: () => T;
  getServerSnapshot: () => T;
}

export interface PersistentStore<T extends string> {
  subscribe: (callback: () => void) => () => void;
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  set: (next: T) => void;
  resetForTests: () => void;
}

export const subscribeMounted = () => () => {};

export function createPersistentStore<T extends string>(
  options: PersistentStoreOptions<T>
): PersistentStore<T> {
  const listeners = new Set<() => void>();
  let memoryValue: T | null = null;

  const emit = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const getSnapshot = (): T => {
    if (typeof window === "undefined") {
      return options.getServerSnapshot();
    }

    try {
      const parsed = options.parse(
        window.localStorage.getItem(options.storageKey)
      );
      if (parsed !== null) {
        return parsed;
      }
    } catch {
      // Fall back to in-memory value when localStorage is blocked/unavailable
    }

    return memoryValue ?? options.getFallback();
  };

  const set = (next: T): void => {
    memoryValue = next;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(options.storageKey, next);
      } catch {
        // Ignore storage errors; memoryValue retains the runtime selection
      }
    }
    emit();
  };

  const subscribe = (callback: () => void): (() => void) => {
    listeners.add(callback);
    if (typeof window === "undefined") {
      return () => {
        listeners.delete(callback);
      };
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === options.storageKey) {
        callback();
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      listeners.delete(callback);
      window.removeEventListener("storage", handleStorage);
    };
  };

  const resetForTests = (): void => {
    memoryValue = null;
  };

  return {
    subscribe,
    getSnapshot,
    getServerSnapshot: options.getServerSnapshot,
    set,
    resetForTests,
  };
}
