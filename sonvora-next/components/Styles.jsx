// The page's stylesheets, in the order the page lists them. React puts them in <head> and shows the
// page once they have loaded, so nothing flashes unstyled.
export default function Styles({ hrefs }) {
  return hrefs.map((href) => <link key={href} rel="stylesheet" href={href} precedence="sonvora" />);
}
