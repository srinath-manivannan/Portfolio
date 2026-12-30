import { createTheme, type Theme } from '@mui/material/styles';

export type ColorMode = 'dark' | 'light';

export function buildAppTheme(mode: ColorMode): Theme {
  const isDark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      primary: {
        // Light mode uses the deeper green so small green text passes WCAG AA on white.
        main: isDark ? '#10B981' : '#047857',
        light: '#34D399',
        dark: isDark ? '#047857' : '#065F46',
        contrastText: isDark ? '#04120C' : '#FFFFFF',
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
      warning: { main: '#D97706' },
      error: { main: '#DC2626' },
    },
    shape: {
      borderRadius: 14,
    },
    typography: {
      fontFamily: '"Inter Variable", "Inter", system-ui, -apple-system, sans-serif',
      h1: {
        fontFamily: '"Space Grotesk Variable", "Space Grotesk", "Inter Variable", sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.04em',
        lineHeight: 1.05,
      },
      h2: {
        fontFamily: '"Space Grotesk Variable", "Space Grotesk", "Inter Variable", sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.03em',
        lineHeight: 1.12,
      },
      h3: {
        fontFamily: '"Space Grotesk Variable", "Space Grotesk", "Inter Variable", sans-serif',
        fontWeight: 600,
        letterSpacing: '-0.022em',
      },
      h4: {
        fontFamily: '"Space Grotesk Variable", "Space Grotesk", "Inter Variable", sans-serif',
        fontWeight: 600,
        letterSpacing: '-0.018em',
      },
      h5: {
        fontFamily: '"Space Grotesk Variable", "Space Grotesk", "Inter Variable", sans-serif',
        fontWeight: 600,
        letterSpacing: '-0.012em',
      },
      h6: {
        fontFamily: '"Space Grotesk Variable", "Space Grotesk", "Inter Variable", sans-serif',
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
            background: isDark
              ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)'
              : 'linear-gradient(135deg, #059669 0%, #0D9488 100%)',
            boxShadow: isDark
              ? '0 8px 24px -8px rgba(16, 185, 129, 0.45)'
              : '0 8px 22px -6px rgba(5, 150, 105, 0.45)',
            '&:hover': {
              background: isDark
                ? 'linear-gradient(135deg, #34D399 0%, #10B981 100%)'
                : 'linear-gradient(135deg, #047857 0%, #0F766E 100%)',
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
