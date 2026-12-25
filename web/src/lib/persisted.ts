import { PersistedState } from 'runed';

export function persisted<T>(
	key: string,
	fallback: T,
	valid: (value: unknown) => value is T
): PersistedState<T> {
	return new PersistedState<T>(key, fallback, {
		serializer: {
			serialize: JSON.stringify,
			deserialize: (raw) => {
				try {
					const parsed: unknown = JSON.parse(raw);
					return valid(parsed) ? parsed : fallback;
				} catch {
					return fallback;
				}
			}
		}
	});
}
