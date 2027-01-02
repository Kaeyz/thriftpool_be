import { Heading, Text } from "react-email";
import { CommunityEmailLayout } from "../../../components/community-email-layout";
import { EmailCode } from "../../../components/email-code";
import { communityEmailStyles as styles } from "../../../styles/community-styles";

export type WelcomeEmailProps = {
  name: string;
  token: string;
};

const WelcomeEmail = ({ name, token }: WelcomeEmailProps) => (
  <CommunityEmailLayout audience="admin" preview="Use your invitation code to set up your admin account.">
    <Heading as="h1" style={styles.heading}>
      You’re invited to the admin portal
    </Heading>
    <Text style={styles.paragraph}>Hi {name},</Text>
    <Text style={styles.paragraph}>
      You’ve been invited to help run Thriftpool. Open the admin portal, choose “Accept admin invitation” and enter this code.
    </Text>
    <EmailCode label="Invitation code" value={token} />
    <Text style={styles.note}>
      This code expires in 3 days. If it has expired, or you don’t have the portal address, ask the admin who invited you.
    </Text>
    <Text style={styles.note}>Never share this code. Thriftpool staff will never ask you for it.</Text>
    <Text style={styles.note}>If you didn’t expect this invitation, ignore this email.</Text>
  </CommunityEmailLayout>
);

WelcomeEmail.PreviewProps = {
  name: "Amina",
  token: "482915",
} satisfies WelcomeEmailProps;

export default WelcomeEmail;
