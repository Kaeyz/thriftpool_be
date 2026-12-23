# Frontend notifications

## Delivery

Notifications are saved for the recipient and app namespace before delivery. The worker checks for new records about every five seconds:

- If the user has a socket connected to that namespace, the server emits `notifications` when either `inApp` or `push` is enabled. Both enabled channels are included in the same event.
- If the user is offline, the server sends email only when `email` is enabled.
- Otherwise, delivery is skipped. The notification remains available in the list.

Push delivery is handled by the frontend and requires an active socket. This is not a backend push service and does not reach offline devices. A missing socket acknowledgement does not trigger an email. A user who disconnects between the online check and the event may miss the real-time event; fetch the list on reconnect.

Presence and socket rooms are currently local to one server instance. Multi-instance deployments need a shared Socket.IO adapter before online detection and real-time delivery work across instances.

## Connect and fetch

Use the authenticated socket for `/web-app` or `/admin-app`; the server automatically joins it to the current user's private room. Do not join the room from the frontend.

The current handshake requires the user's access token and shared server credentials. **Do not embed shared credentials in browser or mobile code.** Use an approved secure gateway or change the backend authentication before connecting an untrusted client.

Fetch the notification list when opening the UI and after reconnecting:

```http
GET /web-app/notifications?page=1&limit=10
GET /admin-app/notifications?page=1&limit=10
```

Use the normal authenticated HTTP client. Results are scoped to the logged-in user and namespace. The response's `data` contains `{ data: Notification[], count, page, limit }`. Merge list and socket results by notification `id`.

## Receive and acknowledge

Listen for `notifications`. The packet has this shape:

```ts
type Notification = {
  id: string;
  user: string;
  namespace: "web-app" | "admin-app";
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown>;
  channels: { inApp: boolean; push: boolean; email: boolean };
  status: "pending" | "sending" | "sent" | "delivered" | "read" | "skipped";
  createdAt: string;
  readAt: string | null;
};

type NotificationPacket = {
  eventEmit: string; // notifications-<userId>
  body: Notification & {
    deliveryChannels: { inApp: boolean; push: boolean };
  };
};
```

`deliveryChannels` tells the frontend what to attempt for this event. `channels` records previously acknowledged or sent channels; it is not the user's preference. An email flag means the email service reported success, not that it reached the inbox. In non-production environments, the email service logs the message instead of sending it.

For example, with an already authenticated Socket.IO client:

```ts
import type { Socket } from "socket.io-client";

function registerNotifications(
  socket: Socket,
  upsert: (notification: Notification) => void,
  showInApp: (notification: Notification) => Promise<void>,
  showPush: (notification: Notification) => Promise<void>,
  refresh: () => void,
) {
  const deliver = async (notification: Notification, channel: "inApp" | "push") => {
    try {
      await (channel === "inApp" ? showInApp(notification) : showPush(notification));
      socket.emit("notification:success", { notificationId: notification.id, channel });
    } catch (error) {
      console.error(`Notification ${channel} delivery failed`, error);
    }
  };

  const onNotification = ({ body }: NotificationPacket) => {
    upsert(body);
    if (body.deliveryChannels.inApp) void deliver(body, "inApp");
    if (body.deliveryChannels.push) void deliver(body, "push");
  };
  const onError = (error: { message: string; data?: unknown }) => {
    console.error("Notification update failed", error);
    refresh();
  };

  socket.on("notifications", onNotification);
  socket.on("notification:error", onError);
  socket.on("connect", refresh);
  refresh();

  return () => {
    socket.off("notifications", onNotification);
    socket.off("notification:error", onError);
    socket.off("connect", refresh);
  };
}
```

Only acknowledge a channel after it succeeds. If both succeed, acknowledge each separately. Multiple tabs or devices may receive the same event; coordinate or deduplicate displays as appropriate.

When the user reads an item:

```ts
socket.emit("notification:read", { notificationID: notification.id });
```

The capital `ID` is required. The server records `readAt`; repeated reads are safe. Updates are scoped to the authenticated user and namespace. There is no positive socket acknowledgement for database updates; handle `notification:error` and refresh the list to reconcile.

## Preferences

Update the current user's settings through `PUT /web-app/users/notification-preference` or `PUT /admin-app/users/notification-preference`:

```json
{ "inApp": true, "push": true, "email": true }
```

New users default to in-app and email enabled and push disabled. `inApp` and `email` are required. Older clients may omit `push`; doing so preserves its current value.

## Notification types

All current business notifications use the `web-app` namespace:

| Type | Recipient | `data` |
| --- | --- | --- |
| `pool_slot_confirmation_requested` | Slot owner | `poolId`, `poolSlotId`, `status: "pending"` |
| `pool_slot_accepted` | Pool owner | `poolId`, `poolSlotId`, `status: "approved"` |
| `pool_slot_rejected` | Pool owner | `poolId`, `poolSlotId`, `status: "rejected"` |
| `pool_slot_revoked` | Slot owner | `poolId`, `poolSlotId`, `status: "revoked"` |
| `community_invitation` | Registered invitee | `communityId`, `inviteId` |

Use these IDs to navigate to the corresponding screen. Invitations to people without an account are sent directly by email.
