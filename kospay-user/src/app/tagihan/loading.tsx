import { AppShell } from "@/components/AppShell";
import { ScreenSkeleton } from "@/components/AppStates";

export default function TagihanLoading() {
  return (
    <AppShell title="Tagihan">
      <ScreenSkeleton rows={3} />
    </AppShell>
  );
}
