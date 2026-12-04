import { redirect } from "next/navigation";

/** Registration uses the existing Better Auth sign-up flow on /sign-in. */
export default function RegisterPage() {
  redirect("/sign-in?mode=up");
}
