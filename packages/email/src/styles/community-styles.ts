// Mirrors the web app's design tokens (thriftpool_fe: packages/ui/src/styles.css).
// Email clients don't support CSS variables, so the values are repeated here.
const colors = {
  page: "#fdf2ec",
  surface: "#ffffff",
  hairline: "#e2e8f0",
  strong: "#393939",
  muted: "#4d4d4d",
  inverse: "#ffffff",
  // The darkest brand orange: white text on it passes WCAG AA, which it doesn't on #f48246.
  action: "#b4500f",
  coverStart: "#6f3017",
  coverEnd: "#ef8a52",
  panel: "#fdf2ec",
  panelBorder: "#fbd9c7",
  panelText: "#8d3d13",
  successPanel: "#e9f3ed",
  successText: "#16452c",
  neutralPanel: "#f1f5f9",
  admin: "#1b1c1c",
};

const fontFamily = "Manrope, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const cardRadius = "14px";

const badge = {
  borderRadius: "9999px",
  display: "inline-block",
  fontSize: "13px",
  fontWeight: "600",
  lineHeight: "20px",
  padding: "2px 10px",
};

const header = {
  borderCollapse: "separate" as const,
  borderRadius: `${cardRadius} ${cardRadius} 0 0`,
  padding: "20px 28px",
};

export const communityEmailStyles = {
  main: {
    backgroundColor: colors.page,
    fontFamily,
    margin: "0",
    padding: "32px 12px",
  },

  container: {
    margin: "0 auto",
    maxWidth: "560px",
    width: "100%",
  },

  card: {
    backgroundColor: colors.surface,
    border: `1px solid ${colors.hairline}`,
    borderCollapse: "separate" as const,
    borderRadius: cardRadius,
  },

  header: {
    ...header,
    backgroundColor: colors.coverStart,
    backgroundImage: `linear-gradient(100deg, ${colors.coverStart}, ${colors.coverEnd})`,
  },

  adminHeader: {
    ...header,
    backgroundColor: colors.admin,
    // Dark mode flips flat colors but not images, and the white logo needs a dark band.
    backgroundImage: `linear-gradient(${colors.admin}, ${colors.admin})`,
  },

  logo: {
    color: colors.inverse,
    display: "inline-block",
    fontSize: "20px",
    fontWeight: "700",
    verticalAlign: "middle",
  },

  eyebrow: {
    color: colors.action,
    fontSize: "12px",
    fontWeight: "700",
    letterSpacing: "1px",
    lineHeight: "20px",
    margin: "0 0 4px",
    textTransform: "uppercase" as const,
  },

  content: {
    padding: "28px 28px 32px",
  },

  heading: {
    color: colors.strong,
    fontSize: "24px",
    fontWeight: "600",
    letterSpacing: "-0.3px",
    lineHeight: "32px",
    margin: "0 0 16px",
    wordBreak: "break-word" as const,
  },

  paragraph: {
    color: colors.muted,
    fontSize: "16px",
    fontWeight: "400",
    lineHeight: "24px",
    margin: "0 0 16px",
    wordBreak: "break-word" as const,
  },

  note: {
    color: colors.muted,
    fontSize: "14px",
    lineHeight: "22px",
    margin: "16px 0 0",
  },

  strong: {
    color: colors.strong,
    fontWeight: "600",
  },

  codePanel: {
    backgroundColor: colors.panel,
    border: `1px solid ${colors.panelBorder}`,
    borderCollapse: "separate" as const,
    borderRadius: cardRadius,
    margin: "8px 0 0",
    padding: "16px 12px",
    textAlign: "center" as const,
  },

  codeLabel: {
    color: colors.panelText,
    fontSize: "13px",
    fontWeight: "600",
    lineHeight: "20px",
    margin: "0",
  },

  code: {
    color: colors.strong,
    fontSize: "32px",
    fontWeight: "700",
    letterSpacing: "8px",
    lineHeight: "44px",
    margin: "0",
    // Balances the space that letterSpacing adds after the last digit.
    paddingLeft: "8px",
  },

  button: {
    backgroundColor: colors.action,
    borderRadius: cardRadius,
    boxSizing: "border-box" as const,
    color: colors.inverse,
    display: "inline-block",
    fontSize: "16px",
    fontWeight: "600",
    lineHeight: "24px",
    margin: "8px 0 0",
    padding: "12px 24px",
    textAlign: "center" as const,
    textDecoration: "none",
  },

  details: {
    border: `1px solid ${colors.hairline}`,
    borderCollapse: "separate" as const,
    borderRadius: cardRadius,
    margin: "0 0 16px",
    padding: "14px 16px",
  },

  detailsTitle: {
    color: colors.strong,
    fontSize: "16px",
    fontWeight: "600",
    lineHeight: "24px",
    margin: "0 0 6px",
    wordBreak: "break-word" as const,
  },

  badges: {
    warning: { ...badge, backgroundColor: colors.panelBorder, color: colors.panelText },
    success: { ...badge, backgroundColor: colors.successPanel, color: colors.successText },
    neutral: { ...badge, backgroundColor: colors.neutralPanel, color: colors.strong },
  },

  footer: {
    padding: "20px 28px 0",
    textAlign: "center" as const,
  },

  footerText: {
    color: colors.muted,
    fontSize: "13px",
    lineHeight: "20px",
    margin: "0 0 4px",
  },

  footerLink: {
    color: colors.muted,
    textDecoration: "underline",
  },
};
