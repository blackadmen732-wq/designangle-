import Shell from '@/components/Shell';

// Pages whose body is "legal".
export default function Layout({ children }) {
  return <Shell bodyClass="legal" headScript="">{children}</Shell>;
}
