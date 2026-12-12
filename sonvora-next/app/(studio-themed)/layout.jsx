import Shell from '@/components/Shell';

// Pages whose body is "studio" and that set the saved theme before they paint.
export default function Layout({ children }) {
  return <Shell bodyClass="studio" headScript="try{if(localStorage.getItem('sonvora.theme')==='light')document.documentElement.dataset.theme='light'}catch(e){}">{children}</Shell>;
}
