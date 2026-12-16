import {validSummaryColor} from '../../../../../supabase/functions/_shared/quote-copy';

// Matches the summary's existing sand, ink and muted theme tokens.
export const defaultSummaryColors = (dark: boolean) => dark
  ? {fondo: '#463b2e', colorAntetitulo: '#bec6bb', colorTitulo: '#f1f3ed'}
  : {fondo: '#f6e9dc', colorAntetitulo: '#70756f', colorTitulo: '#202420'};

function luminance(hex: string): number {
  const channels = [1, 3, 5].map(start => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(color: string, background: number): number {
  const foreground = luminance(color);
  return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
}

export function quoteSummaryColors(fields: Record<string, string> | undefined, dark: boolean) {
  const background = validSummaryColor(fields?.['fondo']) ? fields['fondo'].trim() : null;
  const luminanceValue = luminance(background ?? defaultSummaryColors(dark).fondo);
  const readableText = contrast('#000000', luminanceValue) >= 4.5 ? '#000000' : '#ffffff';
  const heading = (key: string) => {
    const color = fields?.[key];
    if (!validSummaryColor(color)) return null;
    return contrast(color.trim(), luminanceValue) >= 4.5 ? color.trim() : readableText;
  };

  return {
    background,
    text: background ? readableText : null,
    eyebrow: heading('colorAntetitulo'),
    title: heading('colorTitulo'),
  };
}
