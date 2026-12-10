import '@/styles/managed-forms.css';
import Header from '@/components/public/Header';
import Footer from '@/components/public/Footer';
import '@/styles/brand-theme.css';
import '@/styles/client-updates.css';
import '@/styles/stepped-forms.css';
import '@/styles/public-page-spacing.css';
import '@/styles/footer-responsive.css';
import '@/styles/public-typography.css';
import {getPublicOffices} from '@/lib/workspace/public-content';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const offices = await getPublicOffices();
  return <div className="public-site"><a href="#main-content" className="skip-link">Skip to content</a><Header offices={offices}/><main id="main-content" className="site-main">{children}</main><Footer /></div>;
}
