import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CM Music Remote",
  applicationName: "CM Music Remote",
  manifest: "/remote-manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "CM Remote",
    statusBarStyle: "black-translucent",
  },
};

export default function RemoteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
