import { Heading, Text } from "react-email";
import { CommunityEmailLayout } from "../../../components/community-email-layout";
import { EmailCode } from "../../../components/email-code";
import { communityEmailStyles as styles } from "../../../styles/community-styles";

export type VerifyAccountProps = {
  name: string;
  token: string;
};

const VerifyAccount = ({ name, token }: VerifyAccountProps) => (
  <CommunityEmailLayout audience="admin" preview="Use this code to verify your email address.">
    <Heading as="h1" style={styles.heading}>
      Verify your email
    </Heading>
    <Text style={styles.paragraph}>Hi {name},</Text>
    <Text style={styles.paragraph}>Enter this code to verify your email address.</Text>
    <EmailCode label="Verification code" value={token} />
    <Text style={styles.note}>This code expires in 1 hour. If it has expired, you can request a new one from your account.</Text>
    <Text style={styles.note}>Never share this code. Thriftpool staff will never ask you for it.</Text>
  </CommunityEmailLayout>
);

VerifyAccount.PreviewProps = {
  name: "Amina",
  token: "482915",
} satisfies VerifyAccountProps;

export default VerifyAccount;
