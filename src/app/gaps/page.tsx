import { redirect } from "next/navigation";

export default async function GapsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>;
}) {
  const params = await searchParams;
  if (params.userId) {
    redirect(`/dashboard?userId=${encodeURIComponent(params.userId)}#gaps`);
  }
  redirect("/dashboard#gaps");
}
