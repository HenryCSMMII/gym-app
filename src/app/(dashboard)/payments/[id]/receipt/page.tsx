import type { Metadata } from "next";
import { Suspense } from "react";

import {
  PaymentReceipt,
  PaymentReceiptSkeleton,
} from "@/features/payments/components/payment-receipt";

export const metadata: Metadata = {
  title: "Receipt",
};

export default function ReceiptPage({
  params,
}: PageProps<"/payments/[id]/receipt">) {
  return (
    <Suspense fallback={<PaymentReceiptSkeleton />}>
      <PaymentReceipt params={params} />
    </Suspense>
  );
}
