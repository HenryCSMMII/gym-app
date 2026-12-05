import type { Metadata } from "next";
import { Suspense } from "react";

import {
  BackToMembersLink,
  MemberDetail,
  MemberDetailSkeleton,
} from "@/features/members/components/member-detail";

export const metadata: Metadata = {
  title: "Member",
};

export default function MemberPage({ params }: PageProps<"/members/[id]">) {
  return (
    <div className="space-y-4">
      <BackToMembersLink />
      <Suspense fallback={<MemberDetailSkeleton />}>
        <MemberDetail params={params} />
      </Suspense>
    </div>
  );
}
