import "./globals.css";
import AuthGuard from "../components/AuthGuard";
export const metadata = { title: "Krikbuzz Live" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthGuard>{children}</AuthGuard>
      </body>
    </html>
  );
}
