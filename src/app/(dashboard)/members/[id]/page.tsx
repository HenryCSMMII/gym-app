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
import {
  PaymentsPanel,
  PaymentsPanelSkeleton,
} from "@/features/payments/components/payments-panel";

export const metadata: Metadata = {
  title: "Member",
};

// La página compone varias features: la ficha (members), las membresías
// (memberships) y los cobros (payments). Las features no se importan entre sí.
export default function MemberPage({ params }: PageProps<"/members/[id]">) {
  return (
    <div className="space-y-4">
      <BackToMembersLink />
      <Suspense fallback={<MemberDetailSkeleton />}>
        <MemberDetail params={params}>
          <div className="space-y-6">
            <Suspense fallback={<MembershipsPanelSkeleton />}>
              <MembershipsPanel params={params} />
            </Suspense>
            <Suspense fallback={<PaymentsPanelSkeleton />}>
              <PaymentsPanel params={params} />
            </Suspense>
          </div>
        </MemberDetail>
      </Suspense>
    </div>
  );
}
