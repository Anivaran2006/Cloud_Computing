import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { Workspace } from "@/components/Workspace";

export const metadata: Metadata = {
  title: "CloudWise • Cloud cost advisor",
  description: "Compare ABES Cloud costs, test elasticity and share workload scenarios.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Workspace>{children}</Workspace></body></html>;
}
