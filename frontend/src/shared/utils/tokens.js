/**
 * Design Tokens for JavaScript Access
 *
 * Source of truth: frontend/src/index.css (@theme block)
 * This module mirrors CSS custom properties for programmatic use
 * (charts, dynamic styles, component calculations).
 *
 * Do not modify values here — update index.css and sync this file.
 */

export const colors = {
  primitive: {
    darkBg: '#0f1115',
    panel: 'rgba(22, 27, 34, 0.7)',
    panelBorder: 'rgba(255, 255, 255, 0.1)',
    accent: '#00ffcc',
    accentHover: '#00e6b8',
    accentMuted: 'rgba(0, 255, 204, 0.15)',
    accentFocus: 'rgba(0, 255, 204, 0.65)',
    danger: '#ff4d4d',
    dangerHover: '#ff6b6b',
    warning: '#ffaa00',
    warningHover: '#ffbb33',
    success: '#00d47e',
    successHover: '#00e68a',
    textMain: '#e0e6ed',
    textMuted: '#8b949e',
    textDim: '#5a626d',
  },

  semantic: {
    surface: {
      base: '#0f1115',
      panel: 'rgba(22, 27, 34, 0.7)',
      panelHover: 'rgba(22, 27, 34, 0.85)',
      elevated: 'rgba(15, 20, 28, 0.95)',
      overlay: 'rgba(10, 14, 20, 0.98)',
    },
    border: {
      subtle: 'rgba(255, 255, 255, 0.1)',
      default: 'rgba(255, 255, 255, 0.15)',
      emphasis: 'rgba(255, 255, 255, 0.25)',
      focus: 'rgba(0, 255, 204, 0.65)',
    },
    brand: {
      primary: '#00ffcc',
      primaryHover: '#00e6b8',
      primaryMuted: 'rgba(0, 255, 204, 0.15)',
      primaryFocus: 'rgba(0, 255, 204, 0.65)',
    },
    severity: {
      critical: {
        main: '#ff4d4d',
        bg: 'rgba(255, 77, 77, 0.12)',
        border: 'rgba(255, 77, 77, 0.35)',
        text: '#ffffff',
      },
      high: {
        main: '#ff6b35',
        bg: 'rgba(255, 107, 53, 0.12)',
        border: 'rgba(255, 107, 53, 0.35)',
        text: '#ffffff',
      },
      medium: {
        main: '#ffaa00',
        bg: 'rgba(255, 170, 0, 0.12)',
        border: 'rgba(255, 170, 0, 0.35)',
        text: '#0f1115',
      },
      low: {
        main: '#00ffcc',
        bg: 'rgba(0, 255, 204, 0.12)',
        border: 'rgba(0, 255, 204, 0.35)',
        text: '#0f1115',
      },
    },
    status: {
      online: '#00ffcc',
      warning: '#ffaa00',
      offline: '#8b949e',
      maintenance: '#6366f1',
      success: '#00d47e',
    },
    text: {
      primary: '#e0e6ed',
      secondary: '#8b949e',
      tertiary: '#5a626d',
      inverse: '#0f1115',
      onPrimary: '#0f1115',
      onCritical: '#ffffff',
      onWarning: '#0f1115',
      onSuccess: '#0f1115',
    },
    focus: {
      ring: 'rgba(0, 255, 204, 0.65)',
      ringOffset: '#0f1115',
    },
  },
};

export const typography = {
  fontFamily: {
    sans: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'JetBrains Mono', 'Fira Code', 'SF Mono', Menlo, monospace",
    display: "'Space Grotesk', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  fontSize: {
    xs: 'clamp(0.625rem, 0.6rem + 0.125vw, 0.6875rem)',
    sm: 'clamp(0.75rem, 0.7rem + 0.25vw, 0.875rem)',
    base: 'clamp(0.875rem, 0.825rem + 0.25vw, 1rem)',
    lg: 'clamp(1rem, 0.925rem + 0.375vw, 1.125rem)',
    xl: 'clamp(1.25rem, 1.15rem + 0.5vw, 1.5rem)',
    '2xl': 'clamp(1.5rem, 1.35rem + 0.75vw, 1.875rem)',
    '3xl': 'clamp(1.875rem, 1.7rem + 1vw, 2.25rem)',
    '4xl': 'clamp(2.25rem, 2rem + 1.25vw, 3rem)',
  },
  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeight: {
    tight: 1.1,
    snug: 1.375,
    normal: 1.5,
    relaxed: 1.625,
  },
  letterSpacing: {
    tight: '-0.02em',
    normal: '0',
    wide: '0.02em',
    wider: '0.1em',
    widest: '0.2em',
  },
};

export const spacing = {
  0: '0',
  1: '0.25rem',
  2: '0.5rem',
  3: '0.75rem',
  4: '1rem',
  5: '1.25rem',
  6: '1.5rem',
  8: '2rem',
  10: '2.5rem',
  12: '3rem',
  16: '4rem',
  20: '5rem',
  24: '6rem',

  widgetGap: '1rem',
  widgetPadding: '1.25rem',
  sectionGap: '1.5rem',
  pagePadding: '1.5rem',
  sidebarWidth: '18rem',
  topnavHeight: '4rem',
  contentMax: '108rem',
};

export const borderRadius = {
  none: '0',
  sm: '0.25rem',
  md: '0.375rem',
  lg: '0.5rem',
  xl: '0.75rem',
  '2xl': '1rem',
  full: '9999px',
};

export const elevation = {
  0: 'none',
  1: '0 1px 2px rgba(0,0,0,0.15)',
  2: '0 4px 8px rgba(0,0,0,0.2)',
  3: '0 8px 24px rgba(0,0,0,0.25)',
  4: '0 16px 48px rgba(0,0,0,0.3)',
  glass: '0 18px 55px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.04)',
  modal: '0 24px 72px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05)',
  popover: '0 8px 32px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.08)',
};

export const motion = {
  duration: {
    instant: '0ms',
    fast: '120ms',
    normal: '200ms',
    slow: '300ms',
    slower: '500ms',
  },
  easing: {
    linear: 'linear',
    out: 'cubic-bezier(0, 0, 0.2, 1)',
    in: 'cubic-bezier(0.4, 0, 1, 1)',
    inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    bounce: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
  },
  transition: {
    fade: 'opacity 120ms cubic-bezier(0, 0, 0.2, 1)',
    slide: 'transform 200ms cubic-bezier(0, 0, 0.2, 1)',
    scale: 'transform 120ms cubic-bezier(0.34, 1.56, 0.64, 1)',
    panel: 'all 200ms cubic-bezier(0, 0, 0.2, 1)',
    colors: 'background-color 120ms cubic-bezier(0, 0, 0.2, 1), border-color 120ms cubic-bezier(0, 0, 0.2, 1), color 120ms cubic-bezier(0, 0, 0.2, 1)',
  },
};

export const chart = {
  colors: {
    primary: '#00ffcc',
    danger: '#ff4d4d',
    warning: '#ffaa00',
    success: '#00d47e',
    muted: '#8b949e',
    grid: 'rgba(255, 255, 255, 0.06)',
    tooltipBg: '#0f1115',
    tooltipBorder: 'rgba(255, 255, 255, 0.1)',
  },
  severity: {
    critical: '#ff4d4d',
    high: '#ff6b35',
    medium: '#ffaa00',
    low: '#00ffcc',
  },
  status: {
    online: '#00ffcc',
    warning: '#ffaa00',
    offline: '#8b949e',
    success: '#00d47e',
  },
};

export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
};

export const zIndex = {
  dropdown: 50,
  sticky: 100,
  modal: 400,
  popover: 500,
  tooltip: 600,
  toast: 700,
};

/**
 * Helper to get CSS custom property value at runtime
 * Use for dynamic values that can't be statically determined
 */
export function getCssVar(name, fallback) {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/**
 * Severity color map for direct use in charts/components
 */
export const severityColors = {
  critical: colors.semantic.severity.critical.main,
  high: colors.semantic.severity.high.main,
  medium: colors.semantic.severity.medium.main,
  low: colors.semantic.severity.low.main,
};

export const severityBgColors = {
  critical: colors.semantic.severity.critical.bg,
  high: colors.semantic.severity.high.bg,
  medium: colors.semantic.severity.medium.bg,
  low: colors.semantic.severity.low.bg,
};

export const severityBorderColors = {
  critical: colors.semantic.severity.critical.border,
  high: colors.semantic.severity.high.border,
  medium: colors.semantic.severity.medium.border,
  low: colors.semantic.severity.low.border,
};

/**
 * Status color map
 */
export const statusColors = {
  online: colors.semantic.status.online,
  warning: colors.semantic.status.warning,
  offline: colors.semantic.status.offline,
  maintenance: colors.semantic.status.maintenance,
  success: colors.semantic.status.success,
};

export default {
  colors,
  typography,
  spacing,
  borderRadius,
  elevation,
  motion,
  chart,
  breakpoints,
  zIndex,
  severityColors,
  severityBgColors,
  severityBorderColors,
  statusColors,
  getCssVar,
};