import { PersistedState } from "runed";

export function persisted<T>(
  key: string,
  fallback: T,
  valid: (value: unknown) => value is T,
  normalize?: (value: T) => T,
): PersistedState<T> {
  const finish = (value: T) => (normalize ? normalize(value) : value);
  return new PersistedState<T>(key, fallback, {
    serializer: {
      serialize: JSON.stringify,
      deserialize: (raw) => {
        try {
          const parsed: unknown = JSON.parse(raw);
          return finish(valid(parsed) ? parsed : fallback);
        } catch {
          return finish(fallback);
        }
      },
    },
  });
}
