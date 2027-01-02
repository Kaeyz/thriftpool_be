import NotificationEmail, { type NotificationEmailProps } from "../cp/notification";

const AdminNotificationEmail = (props: NotificationEmailProps) => <NotificationEmail {...props} audience="admin" />;

AdminNotificationEmail.PreviewProps = {
  title: "New community",
  message: "Market Traders was created.",
} satisfies NotificationEmailProps;

export default AdminNotificationEmail;
