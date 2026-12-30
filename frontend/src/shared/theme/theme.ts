import { createTheme, type Theme } from '@mui/material/styles';

export type ColorMode = 'dark' | 'light';

export function buildAppTheme(mode: ColorMode): Theme {
  const isDark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? '#10B981' : '#059669',
        light: '#34D399',
        dark: '#047857',
        contrastText: isDark ? '#04120C' : '#FFFFFF',
      },
      secondary: {
        main: isDark ? '#818CF8' : '#4F46E5',
        light: '#A5B4FC',
        dark: '#3730A3',
      },
      background: {
        default: isDark ? '#07090D' : '#F8FAFC',
        paper: isDark ? '#0E131B' : '#FFFFFF',
      },
      text: {
        primary: isDark ? '#F4F6FA' : '#0B1120',
        secondary: isDark ? '#98A4B8' : '#475569',
      },
      divider: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.09)',
      success: { main: '#10B981' },
      warning: { main: '#F59E0B' },
      error: { main: '#EF4444' },
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
      h1: {
        fontFamily: '"Space Grotesk", "Inter", sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.035em',
        lineHeight: 1.06,
      },
      h2: {
        fontFamily: '"Space Grotesk", "Inter", sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.025em',
        lineHeight: 1.15,
      },
      h3: {
        fontFamily: '"Space Grotesk", "Inter", sans-serif',
        fontWeight: 600,
        letterSpacing: '-0.02em',
      },
      h4: {
        fontFamily: '"Space Grotesk", "Inter", sans-serif',
        fontWeight: 600,
        letterSpacing: '-0.015em',
      },
      h5: {
        fontFamily: '"Space Grotesk", "Inter", sans-serif',
        fontWeight: 600,
      },
      h6: {
        fontFamily: '"Space Grotesk", "Inter", sans-serif',
        fontWeight: 600,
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
            backgroundColor: isDark ? '#07090D' : '#F8FAFC',
            color: isDark ? '#F4F6FA' : '#0B1120',
            overflowX: 'hidden',
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            border: isDark
              ? '1px solid rgba(255, 255, 255, 0.08)'
              : '1px solid rgba(15, 23, 42, 0.09)',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            paddingLeft: 18,
            paddingRight: 18,
            '&:focus-visible': {
              outline: `2px solid ${isDark ? '#34D399' : '#059669'}`,
              outlineOffset: 2,
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            fontWeight: 500,
          },
        },
      },
    },
  });
}
