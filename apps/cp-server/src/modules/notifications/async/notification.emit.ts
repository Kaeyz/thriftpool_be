import type { Notification } from "../common/notification.dto";
import { socketService } from "@/runtime/socket/socket";

export const emitNotification = async (
  notification: Notification,
  userId: string,
  deliveryChannels: Pick<Notification["channels"], "inApp" | "push">
): Promise<void> => {
  const { namespace, room } = socketService.getUserTarget(notification.namespace, userId);
  const online = await socketService.isRoomConnected(namespace, room);
  if (online && (deliveryChannels.inApp || deliveryChannels.push)) {
    socketService.emitEvent(
      {
        namespace,
        eventName: "notifications",
        eventEmit: `notifications-${userId}`,
        body: { ...notification, deliveryChannels },
      },
      room
    );
  }
};
