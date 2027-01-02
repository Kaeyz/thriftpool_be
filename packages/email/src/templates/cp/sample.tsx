import { Button, Heading, Text } from "react-email";
import { CommunityEmailLayout } from "../../components/community-email-layout";
import { EmailCode } from "../../components/email-code";
import { communityEmailStyles as styles } from "../../styles/community-styles";

/** Shows every building block. Copy from here when you add an email. */
export const SampleEmail = () => (
  <CommunityEmailLayout preview="The line inboxes show after the subject.">
    <Heading as="h1" style={styles.heading}>
      Thriftpool example email
    </Heading>
    <Text style={styles.paragraph}>Hi there,</Text>
    <Text style={styles.paragraph}>
      Say why you are writing in one or two sentences, with <span style={styles.strong}>names</span> in bold.
    </Text>
    <EmailCode label="Verification code" value="482915" />
    <Text style={styles.note}>Say how long the code works and what to do when it has expired.</Text>
    <Button href="https://thriftpool.com" style={styles.button}>
      Open Thriftpool
    </Button>
    <Text style={styles.note}>If you didn’t expect this email, ignore it.</Text>
  </CommunityEmailLayout>
);

export default SampleEmail;
