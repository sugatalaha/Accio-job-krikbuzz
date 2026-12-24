import "./globals.css";
export const metadata = { title: "Krikbuzz Live" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
