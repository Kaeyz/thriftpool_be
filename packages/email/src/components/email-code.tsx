import { Section, Text } from "react-email";
import { communityEmailStyles as styles } from "../styles/community-styles";

/** One text run, not one box per digit, so the code can be copied and read aloud in one go. */
export const EmailCode = ({ label, value }: { label: string; value: string }) => (
  <Section style={styles.codePanel}>
    <Text style={styles.codeLabel}>{label}</Text>
    <Text style={styles.code}>{value}</Text>
  </Section>
);
