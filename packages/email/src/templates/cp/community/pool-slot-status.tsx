import { Button, Heading, Section, Text } from "react-email";
import { CommunityEmailLayout } from "../../../components/community-email-layout";
import { communityEmailStyles as styles } from "../../../styles/community-styles";

export type PoolSlotStatusProps = {
  memberName: string;
  recipientName?: string;
  recipientType?: "slot_owner" | "pool_owner";
  poolName: string;
  status: "pending" | "approved" | "rejected" | "revoked";
  platformUrl?: string;
};

const statuses = {
  pending: { label: "Pending", badge: styles.badges.warning, message: "Your pool slot request is now pending approval." },
  approved: { label: "Approved", badge: styles.badges.success, message: "Your pool slot has been approved." },
  rejected: { label: "Rejected", badge: styles.badges.neutral, message: "Your pool slot request has been rejected." },
  revoked: { label: "Revoked", badge: styles.badges.neutral, message: "Your pool slot has been revoked." },
} satisfies Record<PoolSlotStatusProps["status"], { label: string; badge: object; message: string }>;

const PoolSlotStatusEmail = ({
  memberName,
  recipientName,
  recipientType = "slot_owner",
  poolName,
  status,
  platformUrl,
}: PoolSlotStatusProps) => {
  const { label, badge, message } = statuses[status];
  const isMemberReply = recipientType === "pool_owner" && (status === "approved" || status === "rejected");
  const text = isMemberReply ? `${memberName} ${status === "approved" ? "accepted" : "rejected"} their pool slot.` : message;

  return (
    <CommunityEmailLayout preview={`${poolName}: ${text}`}>
      <Heading as="h1" style={styles.heading}>
        Pool slot update
      </Heading>
      <Text style={styles.paragraph}>Hi {recipientName || memberName},</Text>
      <Text style={styles.paragraph}>{text}</Text>
      <Section style={styles.details}>
        <Text style={styles.detailsTitle}>{poolName}</Text>
        <span style={badge}>{isMemberReply && status === "approved" ? "Accepted" : label}</span>
      </Section>
      {platformUrl && (
        <Button href={platformUrl} style={styles.button}>
          Open Thriftpool
        </Button>
      )}
    </CommunityEmailLayout>
  );
};

PoolSlotStatusEmail.PreviewProps = {
  memberName: "Amina Bello",
  poolName: "January pool",
  status: "approved",
  platformUrl: "https://thriftpool.com",
} satisfies PoolSlotStatusProps;

export default PoolSlotStatusEmail;
