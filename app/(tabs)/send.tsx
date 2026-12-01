import { Redirect } from "expo-router";

/** The Send tab opens the send flow (handled in the tab bar); this is a fallback. */
export default function SendTab() {
  return <Redirect href="/send" />;
}
