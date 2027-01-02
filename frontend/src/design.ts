import '../../design-system/tokens.js';
import '../../design-system/avatars.js';
import '../../design-system/charts.js';

declare global {
  interface Window {
    HisaabDesign: {
      TOK: { color: Record<'light' | 'dark', Record<string, string>> };
      ic: (name: string, size?: number) => string;
      cssVariables: (theme: string) => string;
    };
    HisaabAvatars: {
      av: (seed: number, size?: number, mood?: string) => string;
      parts: (seed: number) => { c: number };
      PAL: [string, string][];
    };
    HisaabCharts: {
      monthly: (points: { label: string; value: number; selected?: boolean }[]) => string;
    };
  }
}
export const design = window.HisaabDesign;
