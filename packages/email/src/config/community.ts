import MemberInvite from "../templates/cp/community/members-invite";
import PoolSlotStatus from "../templates/cp/community/pool-slot-status";

export const communityEmailConfig = {
  MembersInvite: {
    subject: "You’re invited to join a community on Thriftpool",
    component: MemberInvite,
  },
  PoolSlotStatus: {
    subject: "Pool slot status update",
    component: PoolSlotStatus,
  },
};
