import { Outlet, Link, useLocation } from 'react-router-dom';
import { __ } from '@wordpress/i18n';

// The free variant: no plan flag in this bundle.
import Header from '../../../../bpl-tools/Admin/Header/Free';

const navigation = () => [
    { name: __('Welcome', 'b-slider'), href: '/welcome' },
    { name: __('Demos', 'b-slider'), href: '/demos' },
    { name: __('Pricing', 'b-slider'), href: '/pricing' },
    { name: __('Feature Comparison', 'b-slider'), href: '/feature-comparison' },
    { name: __('Settings', 'b-slider'), href: '/settings' }
];

const Layout = (props) => {
    const location = useLocation();

    return <div className='bPlDashboard'>
        <Header {...props}>
            <nav className='bPlDashboardNav'>
                {navigation()
                    .map((item, index) => <Link
                        key={index}
                        to={item.href}
                        className={`navLink ${location.pathname === item.href ? 'active' : ''}`}
                    >
                        {item.name}
                    </Link>)}
            </nav>
        </Header>

        <main className='bPlDashboardMain'>
            <Outlet />
        </main>
    </div>
}
export default Layout;