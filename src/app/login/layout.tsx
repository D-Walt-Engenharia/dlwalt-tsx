import { SiteFlags } from "@/components/SiteFlags";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Acesso | DWalt Energia", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) {
    return <><div className="flex justify-end px-4 pt-4"><SiteFlags /></div>{children}</>;
}
