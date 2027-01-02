import { Button, Heading, Text } from "react-email";
import { CommunityEmailLayout } from "../../../components/community-email-layout";
import { communityEmailStyles as styles } from "../../../styles/community-styles";

export type AdminInviteProps = {
  acceptInviteUrl: string;
};

const AdminInviteEmail = ({ acceptInviteUrl }: AdminInviteProps) => (
  <CommunityEmailLayout audience="admin" preview="Accept your invitation and set up your admin account.">
    <Heading as="h1" style={styles.heading}>
      You’re invited to the admin portal
    </Heading>
    <Text style={styles.paragraph}>Hi there,</Text>
    <Text style={styles.paragraph}>
      You’ve been invited to join the <span style={styles.strong}>Thriftpool admin portal</span>. Accept your invitation to set up
      your account.
    </Text>
    <Button href={acceptInviteUrl} style={styles.button}>
      Accept invitation
    </Button>
    <Text style={styles.note}>If you didn’t expect this invitation, ignore this email.</Text>
  </CommunityEmailLayout>
);

AdminInviteEmail.PreviewProps = {
  acceptInviteUrl: "https://thriftpool.com",
} satisfies AdminInviteProps;

export default AdminInviteEmail;
