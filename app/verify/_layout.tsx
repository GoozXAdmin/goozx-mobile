import { Redirect, Stack } from "expo-router";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth-context";
import { KycProvider } from "@/lib/kyc";

export default function VerifyLayout() {
  const { c } = useTheme();
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  return (
    <KycProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
    </KycProvider>
  );
}
