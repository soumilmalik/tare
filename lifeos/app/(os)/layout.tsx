import { AutoRefresh, TabBar, TopBar } from "@/components/Chrome";

export default function OsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="wrap">
        <TopBar />
        {children}
      </div>
      <TabBar />
      <AutoRefresh />
    </>
  );
}
