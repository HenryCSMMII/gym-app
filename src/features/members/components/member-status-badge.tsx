import { Badge } from "@/components/ui/badge";

import type { MemberStatus } from "../service";

export function MemberStatusBadge({ status }: { status: MemberStatus }) {
  return status === "ACTIVE" ? (
    <Badge>Active</Badge>
  ) : (
    <Badge variant="outline">Inactive</Badge>
  );
}
