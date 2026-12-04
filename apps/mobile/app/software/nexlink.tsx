/** Deep link inkjetprint://software/nexlink — open printer software focused on NexLink. */
import { Redirect } from "expo-router";

export default function NexLinkDeepLink() {
  return <Redirect href="/support/software" />;
}
