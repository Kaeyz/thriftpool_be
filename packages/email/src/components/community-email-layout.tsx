import type { ReactNode } from "react";
import { Body, Container, Font, Head, Html, Img, Link, Preview, Section, Text } from "react-email";
import { communityEmailStyles as styles } from "../styles/community-styles";

// Emails need absolute public URLs, also when they are sent from a test environment.
const siteUrl = "https://thriftpool.com";
const supportEmail = "info@thriftpool.com";

export interface EmailLayoutDto {
  /** The line that inboxes show after the subject. Never put a code in it: it shows on locked phones. */
  preview: string;
  audience?: "member" | "admin";
  children: ReactNode;
}

export const CommunityEmailLayout = ({ preview, audience = "member", children }: EmailLayoutDto) => (
  <Html lang="en" dir="ltr">
    <Head>
      <meta name="color-scheme" content="light" />
      <meta name="supported-color-schemes" content="light" />
      {/* Stops Outlook from falling back to Times New Roman. */}
      <Font fontFamily="Manrope" fallbackFontFamily={["Arial", "sans-serif"]} />
      <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet" />
    </Head>
    <Body style={styles.main}>
      <Preview>{preview}</Preview>
      <Container lang="en" dir="ltr" style={styles.container}>
        <Section style={styles.card}>
          <Section style={audience === "admin" ? styles.adminHeader : styles.header}>
            <Img src={`${siteUrl}/logos/white-logo.png`} width="136" height="28" alt="Thriftpool" style={styles.logo} />
          </Section>
          <Section style={styles.content}>
            {audience === "admin" && <Text style={styles.eyebrow}>Admin portal</Text>}
            {children}
          </Section>
        </Section>
        <Section style={styles.footer}>
          <Text style={styles.footerText}>
            Need help? Email{" "}
            <Link href={`mailto:${supportEmail}`} style={styles.footerLink}>
              {supportEmail}
            </Link>
          </Text>
          <Text style={styles.footerText}>
            <Link href={`${siteUrl}/privacy`} style={styles.footerLink}>
              Privacy policy
            </Link>
            {" · "}
            <Link href={`${siteUrl}/terms`} style={styles.footerLink}>
              Terms of use
            </Link>
          </Text>
          <Text style={styles.footerText}>© {new Date().getFullYear()} Thriftpool</Text>
        </Section>
      </Container>
    </Body>
  </Html>
);
