/**
 * Bright anime-school UI palette.
 *
 * The semantic aliases (`paper`, `maroon`, and so on) remain available because
 * a few non-UI modules still import them, but the visual language is now built
 * around royal blue, sky cyan, cool white, and a very dark blue outline.
 */
export const colors = {
  ink: "#071833",
  inkSoft: "#264D79",
  paper: "#F3FAFF",
  paperBright: "#FFFFFF",
  maroon: "#087ED1",
  rose: "#35C8FF",
  amber: "#FFE59A",
  sage: "#42D4CF",
  sky: "#65D7FF",
  white: "#FFFFFF",
  overlay: "rgba(3, 18, 42, 0.48)",
  overlayStrong: "rgba(3, 15, 37, 0.86)",
  danger: "#FF4F70",
  navy: "#061A3B",
  navySoft: "#0A376D",
  panel: "rgba(5, 61, 120, 0.96)",
  panelSoft: "rgba(8, 91, 163, 0.92)",
  royal: "#087FD5",
  royalDark: "#04539D",
  royalDeep: "#063B78",
  cyan: "#20C8FF",
  cyanLight: "#A4F0FF",
  cyanBright: "#7DE8FF",
  cyanMuted: "#91CDE7",
  ice: "#F5FBFF",
  text: "#F8FCFF",
  textDark: "#102947",
  textMuted: "#B6D2E8",
  warning: "#FFD166",
} as const;

export const shadows = {
  card: {
    shadowColor: "#02112A",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.34,
    shadowRadius: 13,
    elevation: 10,
  },
  glow: {
    shadowColor: "#2ED5FF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.34,
    shadowRadius: 10,
    elevation: 6,
  },
} as const;
