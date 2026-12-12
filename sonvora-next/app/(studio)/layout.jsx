import Shell from '@/components/Shell';

// Pages whose body is "studio".
export default function Layout({ children }) {
  return <Shell bodyClass="studio" headScript="">{children}</Shell>;
}
