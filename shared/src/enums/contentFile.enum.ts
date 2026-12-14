export const ContentFileRole = {
  LESSON: "LESSON",
  CORRECTION: "CORRECTION",
  SUBMISSION: "SUBMISSION",
} as const;

export type ContentFileRole = typeof ContentFileRole[keyof typeof ContentFileRole];
