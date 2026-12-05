import Link from "next/link";

export default function MemberNotFound() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">
        Member not found
      </h1>
      <p className="text-muted-foreground">
        This member doesn&apos;t exist or was deleted.{" "}
        <Link href="/members" className="underline underline-offset-4">
          Back to members
        </Link>
      </p>
    </div>
  );
}
