export const ClassStatus = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
} as const;

// Type = 'OPEN' | 'CLOSED'
export type ClassStatus = typeof ClassStatus[keyof typeof ClassStatus];