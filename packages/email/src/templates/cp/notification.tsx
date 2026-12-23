import React from "react";
import { Button, Text } from "react-email";
import { CommunityEmailLayout } from "../../components/community-email-layout";
import { communityEmailStyles } from "../../styles/community-styles";

export type NotificationEmailProps = {
  title: string;
  message: string;
  platformUrl?: string;
};

const NotificationEmail = ({ title, message, platformUrl }: NotificationEmailProps) => (
  <CommunityEmailLayout>
    <Text style={communityEmailStyles.h3}>{title}</Text>
    <Text style={communityEmailStyles.paragraph}>{message}</Text>
    {platformUrl && (
      <Button style={communityEmailStyles.button} href={platformUrl}>
        Open platform
      </Button>
    )}
  </CommunityEmailLayout>
);

export default NotificationEmail;
