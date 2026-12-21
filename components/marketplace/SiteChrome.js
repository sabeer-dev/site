import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';

export default function SiteChrome({ children, settings, source }) {
  return (
    <div className="hb-site hb-page">
      <SiteHeader />
      {children}
      <SiteFooter settings={settings} source={source} />
    </div>
  );
}
