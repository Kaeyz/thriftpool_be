import { Button, Heading, Text } from "react-email";
import { CommunityEmailLayout, type EmailLayoutDto } from "../../components/community-email-layout";
import { communityEmailStyles as styles } from "../../styles/community-styles";

export type NotificationEmailProps = {
  title: string;
  message: string;
  platformUrl?: string;
};

const NotificationEmail = ({
  title,
  message,
  platformUrl,
  audience,
}: NotificationEmailProps & Pick<EmailLayoutDto, "audience">) => (
  <CommunityEmailLayout audience={audience} preview={message}>
    <Heading as="h1" style={styles.heading}>
      {title}
    </Heading>
    <Text style={styles.paragraph}>{message}</Text>
    {platformUrl && (
      <Button href={platformUrl} style={styles.button}>
        Open Thriftpool
      </Button>
    )}
    <Text style={styles.note}>You can turn these emails off in your account’s notification settings.</Text>
  </CommunityEmailLayout>
);

NotificationEmail.PreviewProps = {
  title: "Pool slot confirmation",
  message: "Please confirm your slot in January pool.",
  platformUrl: "https://thriftpool.com",
} satisfies NotificationEmailProps;

export default NotificationEmail;
