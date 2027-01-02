import { Heading, Text } from "react-email";
import { CommunityEmailLayout } from "../../../components/community-email-layout";
import { EmailCode } from "../../../components/email-code";
import { communityEmailStyles as styles } from "../../../styles/community-styles";

export type WelcomeEmailProps = {
  name: string;
  token: string;
};

const WelcomeEmail = ({ name, token }: WelcomeEmailProps) => (
  <CommunityEmailLayout preview="Verify your email to start saving together.">
    <Heading as="h1" style={styles.heading}>
      Welcome to Thriftpool
    </Heading>
    <Text style={styles.paragraph}>Hi {name},</Text>
    <Text style={styles.paragraph}>Your account is almost ready. Enter this code to verify your email address.</Text>
    <EmailCode label="Verification code" value={token} />
    <Text style={styles.note}>This code expires in 1 hour. If it has expired, you can request a new one from your account.</Text>
    <Text style={styles.note}>Never share this code. Thriftpool staff will never ask you for it.</Text>
    <Text style={styles.note}>If you didn’t create a Thriftpool account, ignore this email.</Text>
  </CommunityEmailLayout>
);

WelcomeEmail.PreviewProps = {
  name: "Amina",
  token: "482915",
} satisfies WelcomeEmailProps;

export default WelcomeEmail;
