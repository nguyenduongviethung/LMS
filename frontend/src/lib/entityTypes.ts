export interface WithData<T> {
  data: T;
}

export const asWithData = <T>(value: T | WithData<T>): WithData<T> => ({
  data: value && typeof value === 'object' && 'data' in value
    ? (value as WithData<T>).data
    : value as T,
});

export const unwrapData = <T>(value: T | WithData<T>): T => asWithData(value).data;
