import Shell from '@/components/Shell';

// Pages whose body is "auth-page".
export default function Layout({ children }) {
  return <Shell bodyClass="auth-page" headScript="">{children}</Shell>;
}
