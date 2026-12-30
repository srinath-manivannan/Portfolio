import { FONT_DISPLAY, FONT_SANS } from '@/shared/theme/fontStacks';
import { createTheme, type Theme } from '@mui/material/styles';

export type ColorMode = 'dark' | 'light';

/**
 * The two ends of the gradient on the main (green) buttons, at rest and on hover, with the
 * colour of the label. Kept as named values so a test can check every stop against the label:
 * white on the old lighter green was 3.8:1, below the 4.5:1 that WCAG AA asks for.
 */
export const PRIMARY_BUTTON = {
  light: { rest: ['#047857', '#0F766E'], hover: ['#065F46', '#115E59'], label: '#FFFFFF' },
  dark: { rest: ['#10B981', '#059669'], hover: ['#34D399', '#10B981'], label: '#04120C' },
} as const;

/** Page and card backgrounds per mode, as solid colours a contrast check can use. */
export const SURFACES = {
  light: { page: '#F7F9FC', card: '#FFFFFF' },
  dark: { page: '#07090D', card: '#0E131B' },
} as const;

export function buildAppTheme(mode: ColorMode): Theme {
  const isDark = mode === 'dark';
  const button = PRIMARY_BUTTON[mode];
  const gradient = (stops: readonly [string, string]): string =>
    `linear-gradient(135deg, ${stops[0]} 0%, ${stops[1]} 100%)`;

  return createTheme({
    palette: {
      mode,
      primary: {
        // Light mode uses the deeper green so small green text passes WCAG AA on white.
        main: isDark ? '#10B981' : '#047857',
        light: '#34D399',
        dark: isDark ? '#047857' : '#065F46',
        contrastText: button.label,
      },
      secondary: {
        main: isDark ? '#818CF8' : '#4F46E5',
        light: '#A5B4FC',
        dark: '#3730A3',
      },
      background: {
        default: isDark ? '#07090D' : '#F7F9FC',
        paper: isDark ? '#0E131B' : 'rgba(255, 255, 255, 0.88)',
      },
      text: {
        primary: isDark ? '#F4F6FA' : '#090D1F',
        secondary: isDark ? '#98A4B8' : '#475569',
      },
      divider: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)',
      success: { main: isDark ? '#10B981' : '#047857' },
      // Light mode uses the deeper amber so warning text and outlined buttons pass WCAG AA on white.
      warning: { main: isDark ? '#F59E0B' : '#B45309' },
      // Dark mode uses the lighter red: the deeper one is 3.9:1 on a dark card, below WCAG AA.
      error: { main: isDark ? '#F87171' : '#DC2626' },
    },
    shape: {
      borderRadius: 14,
    },
    typography: {
      fontFamily: FONT_SANS,
      // textWrap 'balance': a heading that takes two or three lines gets lines of about the
      // same length, instead of a full line and one leftover word. No line then sits at the
      // edge of its box, so a small change in letter widths (the stand-in font, see
      // fonts.css) does not move a word to another line.
      h1: {
        fontFamily: FONT_DISPLAY,
        fontWeight: 700,
        letterSpacing: '-0.04em',
        lineHeight: 1.05,
        textWrap: 'balance',
      },
      h2: {
        fontFamily: FONT_DISPLAY,
        fontWeight: 700,
        letterSpacing: '-0.03em',
        lineHeight: 1.12,
        textWrap: 'balance',
      },
      h3: {
        fontFamily: FONT_DISPLAY,
        fontWeight: 600,
        letterSpacing: '-0.022em',
        textWrap: 'balance',
      },
      h4: {
        fontFamily: FONT_DISPLAY,
        fontWeight: 600,
        letterSpacing: '-0.018em',
        textWrap: 'balance',
      },
      h5: {
        fontFamily: FONT_DISPLAY,
        fontWeight: 600,
        letterSpacing: '-0.012em',
        textWrap: 'balance',
      },
      h6: {
        fontFamily: FONT_DISPLAY,
        fontWeight: 600,
        textWrap: 'balance',
      },
      button: {
        textTransform: 'none',
        fontWeight: 600,
        letterSpacing: '-0.01em',
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: isDark ? '#07090D' : '#F7F9FC',
            color: isDark ? '#F4F6FA' : '#090D1F',
            overflowX: 'hidden',
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            backdropFilter: isDark ? 'none' : 'blur(14px)',
            WebkitBackdropFilter: isDark ? 'none' : 'blur(14px)',
            border: isDark
              ? '1px solid rgba(255, 255, 255, 0.08)'
              : '1px solid rgba(15, 23, 42, 0.075)',
            boxShadow: isDark
              ? 'none'
              : '0 1px 2px rgba(15, 23, 42, 0.04), 0 12px 32px -12px rgba(15, 23, 42, 0.09)',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 11,
            paddingLeft: 18,
            paddingRight: 18,
            transition: 'transform 160ms ease, box-shadow 160ms ease, background-color 160ms ease',
            '&:focus-visible': {
              outline: `2px solid ${isDark ? '#34D399' : '#059669'}`,
              outlineOffset: 2,
            },
          },
          containedPrimary: {
            background: gradient(button.rest),
            boxShadow: isDark
              ? '0 8px 24px -8px rgba(16, 185, 129, 0.45)'
              : '0 8px 22px -6px rgba(5, 150, 105, 0.45)',
            '&:hover': {
              background: gradient(button.hover),
              transform: 'translateY(-1px)',
              boxShadow: isDark
                ? '0 12px 28px -8px rgba(16, 185, 129, 0.5)'
                : '0 12px 28px -6px rgba(5, 150, 105, 0.5)',
            },
            '&.Mui-disabled': {
              background: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0',
              color: isDark ? 'rgba(255, 255, 255, 0.42)' : '#64748B',
              boxShadow: 'none',
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 9,
            fontWeight: 500,
          },
        },
      },
      // A switch between two or three choices keeps each label on one line and is never squeezed.
      MuiToggleButtonGroup: {
        styleOverrides: { root: { flexShrink: 0 } },
      },
      MuiToggleButton: {
        styleOverrides: { root: { whiteSpace: 'nowrap', textTransform: 'none' } },
      },
      MuiTabs: {
        styleOverrides: {
          indicator: {
            height: 3,
            borderRadius: '3px 3px 0 0',
          },
        },
      },
    },
  });
}
