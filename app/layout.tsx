import "@fontsource-variable/inter/index.css";
import "./globals.css";
import "./cards.css";
import { Shell } from "@/components/Shell";
import { Suspense } from "react";

export const metadata = {
  title: "UPSCTube · UPSC lectures and courses",
  description:
    "Discover curated UPSC Civil Services lectures, subjects and complete courses.",
  icons: { icon: "/mark.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{document.documentElement.dataset.theme=localStorage.getItem("up:theme")||"light"}catch{}',
          }}
        />
        <Suspense>
          <Shell>{children}</Shell>
        </Suspense>
      </body>
    </html>
  );
}
