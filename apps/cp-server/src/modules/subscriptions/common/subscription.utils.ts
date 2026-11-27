import type { SubscriptionDoc } from "../db/subscription.types";
import type { ISSubscription } from "./subscription.dto";

export class SubscriptionUtils {
  static formatDate(date: Date) {
    return date.toISOString().slice(0, 10);
  }

  static getEndDate(startDate: Date, durationMonths: number) {
    const endDate = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + durationMonths, 1));
    const lastDayOfMonth = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth() + 1, 0)).getUTCDate();
    endDate.setUTCDate(Math.min(startDate.getUTCDate(), lastDayOfMonth));
    return this.formatDate(endDate);
  }

  static sanitize(subscription: SubscriptionDoc) {
    const obj = subscription.toJSON();
    return obj as unknown as ISSubscription;
  }
}
