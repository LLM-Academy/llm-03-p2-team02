export const MODEL: string, SYSTEM: string, KINDS: Record<string, string>, COLORS: string[], STYLES: string[]
export function suggest(client: unknown, input: unknown): Promise<{ suggestion: unknown; model: string; usage: { input: number; output: number } }>
