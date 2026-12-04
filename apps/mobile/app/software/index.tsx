/** Deep link inkjetprint://software — redirect to the printer software screen. */
import { Redirect } from "expo-router";

export default function SoftwareDeepLink() {
  return <Redirect href="/support/software" />;
}
