import type { Metadata } from "next";
import { Suspense } from "react";

import {
  BackToMembersLink,
  MemberDetail,
  MemberDetailSkeleton,
} from "@/features/members/components/member-detail";
import {
  MembershipsPanel,
  MembershipsPanelSkeleton,
} from "@/features/memberships/components/memberships-panel";

export const metadata: Metadata = {
  title: "Member",
};

// La página compone dos features: la ficha (members) y el panel de
// membresías (memberships). Las features no se importan entre sí.
export default function MemberPage({ params }: PageProps<"/members/[id]">) {
  return (
    <div className="space-y-4">
      <BackToMembersLink />
      <Suspense fallback={<MemberDetailSkeleton />}>
        <MemberDetail params={params}>
          <Suspense fallback={<MembershipsPanelSkeleton />}>
            <MembershipsPanel params={params} />
          </Suspense>
        </MemberDetail>
      </Suspense>
    </div>
  );
}
