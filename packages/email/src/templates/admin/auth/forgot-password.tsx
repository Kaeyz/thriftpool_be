import { Heading, Text } from "react-email";
import { CommunityEmailLayout } from "../../../components/community-email-layout";
import { EmailCode } from "../../../components/email-code";
import { communityEmailStyles as styles } from "../../../styles/community-styles";

export type ForgotPasswordProps = {
  name: string;
  token: string;
};

const ForgotPassword = ({ name, token }: ForgotPasswordProps) => (
  <CommunityEmailLayout audience="admin" preview="Use this code to choose a new password.">
    <Heading as="h1" style={styles.heading}>
      Reset your password
    </Heading>
    <Text style={styles.paragraph}>Hi {name},</Text>
    <Text style={styles.paragraph}>We received a request to reset your admin password. Enter this code to choose a new one.</Text>
    <EmailCode label="Reset code" value={token} />
    <Text style={styles.note}>
      This code expires in 1 hour. If it has expired, request a new one from the forgot password page.
    </Text>
    <Text style={styles.note}>Never share this code. Thriftpool staff will never ask you for it.</Text>
    <Text style={styles.note}>If you didn’t ask for this, ignore this email. Your password stays the same.</Text>
  </CommunityEmailLayout>
);

ForgotPassword.PreviewProps = {
  name: "Amina",
  token: "482915",
} satisfies ForgotPasswordProps;

export default ForgotPassword;
