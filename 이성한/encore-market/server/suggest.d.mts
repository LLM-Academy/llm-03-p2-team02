export const MODEL: string, SYSTEM: string, KINDS: Record<string, string>, COLORS: string[], STYLES: string[]
export function suggest(client: unknown, input: unknown): Promise<{ suggestion: unknown; model: string; requestId: string | null; usage: { input: number; output: number } }>
