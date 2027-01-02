import { Button, Heading, Text } from "react-email";
import { CommunityEmailLayout } from "../../../components/community-email-layout";
import { communityEmailStyles as styles } from "../../../styles/community-styles";

export type MemberInviteProps = {
  communityName: string;
  platformUrl: string;
};

const MemberInviteEmail = ({ communityName, platformUrl }: MemberInviteProps) => {
  const community = communityName || "a community";

  return (
    <CommunityEmailLayout preview={`Sign up to join ${community} on Thriftpool.`}>
      <Heading as="h1" style={styles.heading}>
        You’re invited to join {community}
      </Heading>
      <Text style={styles.paragraph}>Hi there,</Text>
      <Text style={styles.paragraph}>
        You’ve been invited to save with this community on Thriftpool. Sign up with the email address this message was sent to,
        then accept the invitation in your account.
      </Text>
      <Button href={platformUrl} style={styles.button}>
        Sign up on Thriftpool
      </Button>
      <Text style={styles.note}>If you didn’t expect this invitation, ignore this email.</Text>
    </CommunityEmailLayout>
  );
};

MemberInviteEmail.PreviewProps = {
  communityName: "Market Traders",
  platformUrl: "https://thriftpool.com",
} satisfies MemberInviteProps;

export default MemberInviteEmail;
