# Frontend notifications

Backend async handlers are separated into `async/notification.jobs.ts` for queued jobs,
`async/notification.emit.ts` for outgoing notifications, and
`async/notification.events.ts` for incoming acknowledgements and read events.

The service imports the worker client and socket instance without importing their
handler-registration modules. Worker setup registers handlers with `appWorker.init(events)`,
so jobs and socket events can import `NotificationService` directly without a runtime cycle.
Reported email failures reset the notification to pending and throw an `AppError`.
Unexpected exceptions propagate to the worker without a service-level catch and
can leave the notification in `sending`, requiring manual recovery.

## Delivery

Notifications are saved for the recipient and app namespace. Each notification queues an immediate socket delivery job and an email check delayed by ten seconds, on separate queues:

- The socket job emits `notifications` if the user is connected to that namespace and either `inApp` or `push` is enabled. Both enabled channels are included in the same event.
- The email check sends email if the notification is still pending and the user's `email` preference is enabled. A delivery acknowledgement or read update received before the email is claimed prevents the fallback, even when the user is online.
- If no channel succeeds or email is disabled, the notification remains pending and available in the list.

Push delivery is handled by the frontend and requires an active socket. This is not a backend push service and does not reach offline devices. A user who misses the real-time event can fetch the list on reconnect.

Presence and socket rooms are currently local to one server instance. Multi-instance deployments need a shared Socket.IO adapter before online detection and real-time delivery work across instances.

The worker requires Redis and maintains its connections while running. If the server sleeps, jobs wait until a worker is running again. Jobs are not automatically retried: a job can fail if it runs before the transaction commits. A crash during an email send can leave the notification in `sending` and require manual recovery. Notifications left pending by the previous polling implementation are not automatically queued. Jobs already queued under the previous `notification-deliver` and `notification-check` queue names are not consumed by the new event queues.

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
  const onError = (error: { errorCode: number; type: string; message: string; data: unknown }) => {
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

`notification:error` uses the same `AppError` shape as HTTP errors: `errorCode`, `type`, `message`, and `data`.
Only acknowledge a channel after it succeeds. If both succeed, acknowledge each separately. A success or read update arriving after an email send has started cannot cancel the send. Multiple tabs or devices may receive the same event; coordinate or deduplicate displays as appropriate.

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
| `pool_slot_bank_account_updated` | Pool owner | `poolId`, `poolSlotId` |
| `community_invitation` | Registered invitee | `communityId`, `inviteId` |
| `community_invitation_accepted` / `community_invitation_rejected` | Active community owners | `communityId`, `inviteId`, `status` |
| `invoice_created` | Invoice sender | `invoiceId`, `poolId`, `poolSlotId`, `turnNumber`, `amount`, `currencyCode`, `dueDate` |
| `transaction_approval_requested` | Invoice receiver | `transactionId`, `invoiceId`, `status` |
| `transaction_approved` / `transaction_rejected` | Invoice sender | `transactionId`, `invoiceId`, `status` |
| `community_member_role_updated` | Affected member | `communityId`, `memberId`, `role` |
| `community_member_suspended` / `community_member_reactivated` | Affected member | `communityId`, `memberId`, `status` |
| `bank_account_created` / `bank_account_details_updated` | Bank-account owner | `bankAccountId` |

Use these IDs to navigate to the corresponding screen. Invitations to people without an account are sent directly by email.
Bank-account notifications never include account details.
