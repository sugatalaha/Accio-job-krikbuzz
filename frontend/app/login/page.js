import AuthForm from "../../src/components/AuthForm";

export const metadata = { title: "Log in · Krikbuzz" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
