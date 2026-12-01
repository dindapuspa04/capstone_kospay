import { AppShell } from "@/components/AppShell";
import { ScreenSkeleton } from "@/components/AppStates";

export default function Loading() {
  return (
    <AppShell title="KosPay Penghuni">
      <ScreenSkeleton rows={2} />
    </AppShell>
  );
}
