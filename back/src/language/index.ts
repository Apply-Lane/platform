export const LANGUAGES = ['es', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_PROPERTY = { enum: LANGUAGES, enumName: 'Language' } as const;
