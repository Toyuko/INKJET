/** Legacy share links → /products/[slug]. */
import { redirect } from "next/navigation";

type Props = { params: Promise<{ slug: string }> };

export default async function LegacyProductRedirect({ params }: Props) {
  const { slug } = await params;
  redirect(`/products/${slug}`);
}
