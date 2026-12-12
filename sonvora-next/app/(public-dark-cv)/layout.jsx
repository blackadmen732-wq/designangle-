import Shell from '@/components/Shell';

// Pages whose body is "public dark cv" and that set the saved theme before they paint.
export default function Layout({ children }) {
  return <Shell bodyClass="public dark cv" headScript="document.documentElement.classList.add('js');try{if(localStorage.getItem('sonvora.theme')==='light')document.documentElement.dataset.theme='light'}catch(e){}">{children}</Shell>;
}
