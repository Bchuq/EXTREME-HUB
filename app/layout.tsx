import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Extreme Hub",
  description: "Geometry Dash Extreme Demon Community",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>;
}
