import { __ } from '@wordpress/i18n';
import { image as imageIcon, postDoc as postIcon, woo as wooIcon, video as videoIcon, socialFeed as socialFeedIcon, layers as layersIcon, instagramIcon, youtubeIcon, rssIcon, syncIcon } from '../../utils/icons';
import { businessDemoIcon, fashionDemoIcon, realEstateDemoIcon, shopDemoIcon, elementorTabIcon, gutenbergTabIcon, phpTabIcon, shortcodeTabIcon } from './icons';


const slug = 'b-slider';

// Set by admin-menu.php: the plugin's own assets/images/ folder.
const imagesUrl = ('undefined' !== typeof window && window.bSliderImagesUrl) || '';

export const dashboardInfo = (info) => {
    const { version, adminUrl, deleteDataOnUninstall = false, uninstallNonce = '' } = info;

    return {
        name: 'B Slider Block',
        displayName: `B Slider Block - Create Responsive Image, Post, Product, Video and Block Sliders`,
        description: __('bSlider is a WordPress slider plugin that lets you create responsive sliders from images, posts, WooCommerce products, videos, or slides built out of Gutenberg blocks, using the block or a shortcode.', 'b-slider'),
        slug,
        version,
        displayOurPlugins: false,
        media: {
            logo: `${imagesUrl}dashboard-icon.png`,
            thumbnail: `${imagesUrl}dashboard-thumbnail.png`,
            video: 'https://www.youtube.com/watch?v=DOvUG5ArWHE&t=3s'
        },
        pages: {
            org: `https://wordpress.org/plugins/${slug}/`,
            docs: `https://bplugins.com/docs/${slug}/`,
            pricing: `https://bplugins.com/products/${slug}/pricing`,
            featureRequest: 'https://bplugins.com/products/b-slider/roadmap-and-ideas/',
        },
        freemius: {
            product_id: 19318,
            plan_id: 32001
        },
        adminUrl,
        deleteDataOnUninstall,
        uninstallNonce,
        startButton: {          // ← new — drives the primary CTA button in the hero card
            label: __('Start Now', 'b-slider'),
            url: `${adminUrl}post-new.php?post_type=bsb`
        }
    }
}

// The Settings page: "Delete data on uninstall" (saved by admin-menu.php, used by uninstall.php).
export const settingsInfo = {
    ajaxAction: 'b_slider_save_uninstall_option',
    cleanupItems: [
        __('All sliders saved under bSlider → All Sliders (their shortcodes stop showing anything)', 'b-slider'),
        __('Plugin settings: Google Fonts, and the Template Library and Stock Images connections', 'b-slider'),
        __('Template Library favorites', 'b-slider')
    ]
};

export const demoInfo = {
    allInOneLabel: __('See All Demos', 'b-slider'),
    allInOneLink: 'https://bplugins.com/products/b-slider/#demos',
    demos: [
        {
            icon: layersIcon(24, 24),
            title: __('Gutenberg', 'b-slider'),
            children: [
                {
                    title: 'Luxury Real Estate Lightbox Slider (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/luxury-real-estate-lightbox-slider/'
                },
                {
                    title: 'Photography Portfolio Slider',
                    url: 'https://b-slider.bplugins.com/demo/photography-portfolio-slider-with-lightbox-captions/'
                },
                {
                    title: 'Movie Showcase Slider (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/movie-showcase-slider-counters-gallery-trailer-lightbox/'
                },
                {
                    title: 'Business Intro to Contact (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/business-intro-to-contact/'
                },
                {
                    title: 'Software Products & Reviews (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/software-products-reviews/'
                },
                {
                    title: 'Full Page Portfolio (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/full-page-portfolio/'
                },
                {
                    title: 'What Our Customers Say (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/what-our-customers-say/'
                },
                {
                    title: 'Live Product Carousel',
                    url: 'https://b-slider.bplugins.com/demo/woocommerce-products-live-product-carousel/'
                },
                {
                    title: 'Dynamic Post Slider',
                    url: 'https://b-slider.bplugins.com/demo/dynamic-post-slider-live-wordpress-data/'
                },
                {
                    title: 'Agency Portfolio Cover Slides (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/agency-portfolio-full-screen-cover-slides/'
                },
                {
                    title: 'Restaurant Menu Carousel',
                    url: 'https://b-slider.bplugins.com/demo/restaurant-menu-carousel-with-3-cards-per-view/'
                },
                {
                    title: 'SaaS Product Launch (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/saas-product-launch/'
                }
            ]
        },
        {
            icon: businessDemoIcon(24, 24),
            title: __('Business Sliders', 'b-slider'),
            children: [
                {
                    title: 'Creative Digital Agency Slider',
                    url: 'https://b-slider.bplugins.com/demo/creative-digital-agency-slider/'
                },
                {
                    title: 'Digital Marketing Agency Slider',
                    url: 'https://b-slider.bplugins.com/demo/digital-marketing-agency-slider/'
                },
                {
                    title: 'Interior Design Studio Slider',
                    url: 'https://b-slider.bplugins.com/demo/interior-design-studio-slider/'
                },
                {
                    title: 'Creative Design Agency Slider',
                    url: 'https://b-slider.bplugins.com/demo/creative-design-agency-slider/'
                },
                {
                    title: 'Dark Digital Agency Hero Slider',
                    url: 'https://b-slider.bplugins.com/demo/dark-digital-agency-hero-slider/'
                },
                {
                    title: 'Gradient Illustration Agency Slider',
                    url: 'https://b-slider.bplugins.com/demo/gradient-illustration-agency-slider/'
                },
                {
                    title: 'Arch Photo Business Slider (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/arch-photo-business-slider/'
                },
                {
                    title: 'Gradient Wave Business Slider',
                    url: 'https://b-slider.bplugins.com/demo/gradient-wave-business-slider/'
                },
                {
                    title: 'Elegant Corporate Agency Slider',
                    url: 'https://b-slider.bplugins.com/demo/elegant-corporate-agency-slider/'
                },
                {
                    title: 'Bold Corporate Business Slider',
                    url: 'https://b-slider.bplugins.com/demo/bold-corporate-business-slider/'
                },
                {
                    title: 'Modern Consulting Agency Slider',
                    url: 'https://b-slider.bplugins.com/demo/modern-consulting-agency-slider/'
                },
                {
                    title: 'Charity & Donation Slider',
                    url: 'https://b-slider.bplugins.com/demo/charity-donation-slider/'
                },
                {
                    title: 'Fullscreen Business Hero Slider',
                    url: 'https://b-slider.bplugins.com/demo/fullscreen-business-hero-slider/'
                },
                {
                    title: 'Elegant Business Consulting Slider',
                    url: 'https://b-slider.bplugins.com/demo/elegant-business-consulting-slider/'
                },
                {
                    title: 'Corporate Leadership Slider',
                    url: 'https://b-slider.bplugins.com/demo/corporate-leadership-slider/'
                },
                {
                    title: 'Dark Business Agency Slider',
                    url: 'https://b-slider.bplugins.com/demo/dark-business-agency-slider/'
                },
                {
                    title: 'Creative Brand Agency Slider',
                    url: 'https://b-slider.bplugins.com/demo/creative-brand-agency-slider/'
                },
                {
                    title: 'SaaS Business Hero Slider',
                    url: 'https://b-slider.bplugins.com/demo/saas-business-hero-slider/'
                },
                {
                    title: 'Bold Creative Agency Slider',
                    url: 'https://b-slider.bplugins.com/demo/bold-creative-agency-slider/'
                },
                {
                    title: 'Business Web Agency Slider',
                    url: 'https://b-slider.bplugins.com/demo/business-web-agency-slider/'
                },
                {
                    title: 'Banking & Fintech Hero Slider – Split Color Panel',
                    url: 'https://b-slider.bplugins.com/demo/banking-fintech-hero-slider-split-color-panel/'
                },
                {
                    title: 'SaaS App Showcase Slider – Laptop Mockup Hero',
                    url: 'https://b-slider.bplugins.com/demo/saas-app-showcase-slider-laptop-mockup-hero/'
                },
                {
                    title: 'Analytics Hero Slider – Full-Screen Business Slider',
                    url: 'https://b-slider.bplugins.com/demo/analytics-hero-slider-full-screen-business-slider/'
                },
                {
                    title: 'Creative Agency Hero Slider',
                    url: 'https://b-slider.bplugins.com/demo/creative-agency-hero-slider/'
                },
                {
                    title: 'Split Hero Slider – Agency & Startup',
                    url: 'https://b-slider.bplugins.com/demo/split-hero-slider-agency-startup/'
                },
                {
                    title: 'Service Hero Block – Cyber Security',
                    url: 'https://b-slider.bplugins.com/demo/service-hero-block-cyber-security/'
                },
                {
                    title: 'Feature Slider – Product Highlights',
                    url: 'https://b-slider.bplugins.com/demo/feature-slider-product-highlights/'
                },
                {
                    title: 'Animated City Slider – Day to Night',
                    url: 'https://b-slider.bplugins.com/demo/animated-city-slider-day-to-night/'
                },
                {
                    title: 'Static Hero Slider – Interior Design Studio',
                    url: 'https://b-slider.bplugins.com/demo/static-hero-slider-interior-design-studio/'
                },
                {
                    title: 'Full Width Blog Hero Slider – Travel & Lifestyle',
                    url: 'https://b-slider.bplugins.com/demo/full-width-blog-hero-slider-travel-lifestyle/'
                },
                {
                    title: 'Gradient Hero Slider – SaaS & App Landing',
                    url: 'https://b-slider.bplugins.com/demo/gradient-hero-slider-saas-app-landing/'
                },
                {
                    title: 'Productivity Guide',
                    url: 'https://b-slider.bplugins.com/demo/productivity-guide/'
                },
                {
                    title: 'Creative Process (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/creative-process/'
                },
                {
                    title: 'Client Logos (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/client-logos/'
                },
                {
                    title: 'Web Agency 2',
                    url: 'https://b-slider.bplugins.com/demo/web-agency-2/'
                },
                {
                    title: 'Web Agency (168)',
                    url: 'https://b-slider.bplugins.com/demo/web-agency-168/'
                },
                {
                    title: 'Web Agency (823)',
                    url: 'https://b-slider.bplugins.com/demo/web-agency-823/'
                },
                {
                    title: 'Trend Business',
                    url: 'https://b-slider.bplugins.com/demo/trend-business/'
                },
                {
                    title: 'Startup Investor',
                    url: 'https://b-slider.bplugins.com/demo/startup-investor/'
                },
                {
                    title: 'Startup Ideas',
                    url: 'https://b-slider.bplugins.com/demo/startup-ideas/'
                },
                {
                    title: 'Red Business Agency',
                    url: 'https://b-slider.bplugins.com/demo/red-business-agency/'
                },
                {
                    title: 'Modern Startup Agency',
                    url: 'https://b-slider.bplugins.com/demo/modern-startup-agency/'
                },
                {
                    title: 'Modern Business',
                    url: 'https://b-slider.bplugins.com/demo/modern-business/'
                },
                {
                    title: 'Mobile App – RTL',
                    url: 'https://b-slider.bplugins.com/demo/mobile-app-rtl/'
                },
                {
                    title: 'Marketing Agency (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/marketing-agency/'
                },
                {
                    title: 'Lawyer',
                    url: 'https://b-slider.bplugins.com/demo/lawyer/'
                },
                {
                    title: 'Innovative Web Design (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/innovative-web-design/'
                },
                {
                    title: 'Grow Business (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/grow-business/'
                },
                {
                    title: 'Green Business (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/green-business/'
                },
                {
                    title: 'Future Agency (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/future-agency/'
                },
                {
                    title: 'Freelancer Hire',
                    url: 'https://b-slider.bplugins.com/demo/freelancer-hire/'
                },
                {
                    title: 'East Agency – RTL',
                    url: 'https://b-slider.bplugins.com/demo/east-agency-rtl/'
                }
            ]
        },
        {
            icon: fashionDemoIcon(24, 24),
            title: __('Fashion & Beauty', 'b-slider'),
            children: [
                {
                    title: 'Sunglasses Shop',
                    url: 'https://b-slider.bplugins.com/demo/sunglasses-shop/'
                },
                {
                    title: 'Selfcare Blog',
                    url: 'https://b-slider.bplugins.com/demo/selfcare-blog/'
                },
                {
                    title: 'Perfume Shop',
                    url: 'https://b-slider.bplugins.com/demo/perfume-shop/'
                },
                {
                    title: 'Jewelry Video',
                    url: 'https://b-slider.bplugins.com/demo/jewelry-video/'
                },
                {
                    title: 'Fashion Blog',
                    url: 'https://b-slider.bplugins.com/demo/fashion-blog/'
                },
                {
                    title: 'Beauty Blog',
                    url: 'https://b-slider.bplugins.com/demo/beauty-blog/'
                },
                {
                    title: 'Suit Shop',
                    url: 'https://b-slider.bplugins.com/demo/suit-shop/'
                },
                {
                    title: 'Ladies Perfume Shop (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/ladies-perfume-shop/'
                },
                {
                    title: 'Fashion',
                    url: 'https://b-slider.bplugins.com/demo/fashion/'
                },
                {
                    title: 'Dark Fashion Shop',
                    url: 'https://b-slider.bplugins.com/demo/dark-fashion-shop/'
                },
                {
                    title: 'Cloth Shop 2',
                    url: 'https://b-slider.bplugins.com/demo/cloth-shop-2/'
                }
            ]
        },
        {
            icon: realEstateDemoIcon(24, 24),
            title: __('Real Estate', 'b-slider'),
            children: [
                {
                    title: 'Real Estate Listings',
                    url: 'https://b-slider.bplugins.com/demo/real-estate-listings/'
                },
                {
                    title: 'Architecture',
                    url: 'https://b-slider.bplugins.com/demo/architecture/'
                },
                {
                    title: 'Construction Blog',
                    url: 'https://b-slider.bplugins.com/demo/construction-blog/'
                },
                {
                    title: 'Modern Architecture',
                    url: 'https://b-slider.bplugins.com/demo/modern-architecture/'
                },
                {
                    title: 'Interior Design',
                    url: 'https://b-slider.bplugins.com/demo/interior-design/'
                },
                {
                    title: 'Home design (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/home-design/'
                },
                {
                    title: 'Construction Co',
                    url: 'https://b-slider.bplugins.com/demo/construction-co/'
                },
                {
                    title: 'Construction',
                    url: 'https://b-slider.bplugins.com/demo/construction/'
                },
                {
                    title: 'Architecture Group',
                    url: 'https://b-slider.bplugins.com/demo/architecture-group/'
                },
                {
                    title: 'Real Estate Vimeo',
                    url: 'https://b-slider.bplugins.com/demo/real-estate-vimeo-2/'
                }
            ]
        },
        {
            icon: shopDemoIcon(24, 24),
            title: __('Shop Slider', 'b-slider'),
            children: [
                {
                    title: 'Flower Shop',
                    url: 'https://b-slider.bplugins.com/demo/flower-shop/'
                },
                {
                    title: 'Shop Cards',
                    url: 'https://b-slider.bplugins.com/demo/shop-cards/'
                },
                {
                    title: 'Brew Yourself',
                    url: 'https://b-slider.bplugins.com/demo/brew-yourself/'
                },
                {
                    title: 'Winter Shop',
                    url: 'https://b-slider.bplugins.com/demo/winter-shop/'
                },
                {
                    title: 'Shoe’s Shop',
                    url: 'https://b-slider.bplugins.com/demo/shoes-shop/'
                },
                {
                    title: 'Decorative Shop',
                    url: 'https://b-slider.bplugins.com/demo/decorative-shop/'
                },
                {
                    title: 'Plants Shop',
                    url: 'https://b-slider.bplugins.com/demo/plants-shop/'
                },
                {
                    title: 'Cosmetics',
                    url: 'https://b-slider.bplugins.com/demo/cosmetics/'
                },
                {
                    title: 'Minimal Shop (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/minimal-shop/'
                },
                {
                    title: 'Watch Showcase',
                    url: 'https://b-slider.bplugins.com/demo/watch-showcase/'
                }
            ]
        },
        {
            icon: socialFeedIcon(24, 24),
            title: __('Social feeds (Pro)', 'b-slider'),
            children: [
                {
                    icon: instagramIcon(24, 24),
                    title: 'Shoppable Instagram Feed Product Wall',
                    url: 'https://b-slider.bplugins.com/demo/shoppable-instagram-feed-product-wall/'
                },
                {
                    icon: instagramIcon(24, 24),
                    title: 'Shoppable Feed Product Display',
                    url: 'https://b-slider.bplugins.com/demo/shoppable-feed-product-display/'
                },
                {
                    icon: instagramIcon(24, 24),
                    title: 'Shoppable Instagram Reels Wall',
                    url: 'https://b-slider.bplugins.com/demo/shoppable-instagram-reels-wall/'
                },
                {
                    icon: instagramIcon(24, 24),
                    title: 'Live Outfit Video Showcase',
                    url: 'https://b-slider.bplugins.com/demo/live-outfit-video-showcase/'
                },
                {
                    icon: youtubeIcon(24, 24),
                    title: 'Tech Reviews Channel Hub & Subscribe Booster',
                    url: 'https://b-slider.bplugins.com/demo/youtube-channel-showcase-subscribe-booster/'
                },
                {
                    icon: youtubeIcon(24, 24),
                    title: 'Vogue Fashion Runway & Cinema Lounge',
                    url: 'https://b-slider.bplugins.com/demo/youtube-video-academy-cinema-theater/'
                },
                {
                    icon: youtubeIcon(24, 24),
                    title: 'freeCodeCamp Developer Learning Portal',
                    url: 'https://b-slider.bplugins.com/demo/freecodecamp-developer-learning-portal/'
                },
                {
                    icon: rssIcon(24, 24),
                    title: 'Automated RSS News Digest Magazine Grid',
                    url: 'https://b-slider.bplugins.com/demo/automated-rss-news-digest-magazine-grid/'
                },
                {
                    icon: rssIcon(24, 24),
                    title: 'Featured Article Multi-Column Magazine Layout',
                    url: 'https://b-slider.bplugins.com/demo/featured-article-multi-column-magazine-layout/'
                },
                {
                    icon: syncIcon(24, 24),
                    title: 'Dynamic E-Commerce & Product Showcase Grid',
                    url: 'https://b-slider.bplugins.com/demo/dynamic-api-portfolio-cdn-content-grid/'
                }
            ]
        },
        {
            icon: imageIcon(24, 24),
            title: __('Image Slider', 'b-slider'),
            children: [
                {
                    title: 'Default (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/default/'
                },
                {
                    title: 'Image Slider',
                    url: 'https://b-slider.bplugins.com/demo/image-slider/'
                },
                {
                    title: 'Animation Slider (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/animation-slider/'
                },
                {
                    title: 'Vertical Slide (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/vertical-slide/'
                },
                {
                    title: 'Slide on Mouse Wheel (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/slide-on-mouse-wheel/'
                },
                {
                    title: 'Arrow Follow Mouse (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/arrow-follow-mouse/'
                },
                {
                    title: 'Mouse Drag Slide, Default Layout (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/mouse-drag-slide/'
                },
                {
                    title: 'Image Indicators (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/image-indicators/'
                }
            ]
        },
        {
            icon: postIcon(24, 24),
            title: __('Posts Slider', 'b-slider'),
            children: [
                {
                    title: 'Default Layout',
                    url: 'https://b-slider.bplugins.com/demo/posts-default-layout/'
                },
                {
                    title: 'Default Layout Fade Effect',
                    url: 'https://b-slider.bplugins.com/demo/posts-default-layout-fade-effect/'
                },
                {
                    title: 'Carousel Layout Grid Style (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/posts-carosel-layout-grid-style/'
                },
                {
                    title: 'Carousel Layout Ticker Style (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/post-carousel-layout-ticker-style/'
                }
            ]
        },
        {
            icon: wooIcon(24, 24),
            title: __('WooCommerce Slider', 'b-slider'),
            children: [
                {
                    title: 'Carousel Layout',
                    url: 'https://b-slider.bplugins.com/demo/woo-carousel-layout/'
                },
                {
                    title: 'Grid Layout',
                    url: 'https://b-slider.bplugins.com/demo/woo-grid-layout/'
                },
                {
                    title: 'Carousel Layout Center Style',
                    url: 'https://b-slider.bplugins.com/demo/woo-carousel-layout-center-style/'
                },
                {
                    title: 'Thumbnails Layout (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/woo-thumbnails-layout/'
                }
            ]
        },
        {
            icon: videoIcon(24, 24),
            title: __('Video Slider', 'b-slider'),
            children: [
                {
                    title: 'Thumbnails Layout',
                    url: 'https://b-slider.bplugins.com/demo/video-thumbnails-layout/'
                },
                {
                    title: 'Carousel Layout 3D Style (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/video-carousel-layout-3d-style/'
                },
                {
                    title: 'Carousel Layout Ticker Style (Pro)',
                    url: 'https://b-slider.bplugins.com/demo/video-carousel-layout-ticker-style/'
                }
            ]
        }
    ]
}

export const welcomeInfo = (adminUrl) => ({
    keywords: [__('Image', 'b-slider'), __('Post', 'b-slider'), 'WooCommerce', __('Video', 'b-slider')],
    keywordsLabel: __('Select Source Type', 'b-slider'),
    gettingStarted: {
        tabs: [
            {
                key: 'gutenberg',
                label: __('Gutenberg', 'b-slider'),
                icon: gutenbergTabIcon,
                steps: [
                    {
                        num: 1,
                        title: __('Add the B Slider Block', 'b-slider'),
                        body: __('Open the block editor on any post or page. Click the <strong>+</strong> icon in the top-left corner or type <strong>/b slider</strong> to find and insert the B Slider block.', 'b-slider'),
                        link: { url: `${adminUrl}post-new.php`, label: __('Open Editor', 'b-slider') }
                    },
                    {
                        num: 2,
                        title: __('Select Source Type', 'b-slider'),
                        body: __('Pick what the slides are built from — <strong>Image</strong>, <strong>Posts</strong>, <strong>WooCommerce</strong>, <strong>Video</strong>, or <strong>Gutenberg Blocks</strong> to build each slide out of real blocks. <strong>Social &amp; External Feeds</strong> (YouTube, Instagram, RSS, JSON) is available in Pro.', 'b-slider')
                    },
                    {
                        num: 3,
                        title: __('Select Layout Type', 'b-slider'),
                        body: __('Choose how the slides are arranged — <strong>Slider</strong>, <strong>Carousel</strong>, <strong>Grid</strong>, or <strong>Thumbnails</strong>. Pro adds a <strong>List</strong> layout. Gutenberg Blocks slides use the Slider layout; bSlider Pro adds a Carousel layout for them.', 'b-slider')
                    },
                    {
                        num: 4,
                        title: __('Publish', 'b-slider'),
                        body: __('Once everything is configured, click Publish. Check the <strong>Title</strong> and <strong>Description</strong> of each slide first.', 'b-slider')
                    }
                ]
            },
            {
                key: 'shortcode',
                label: __('ShortCode', 'b-slider'),
                icon: shortcodeTabIcon,
                steps: [
                    {
                        num: 1,
                        title: __('Add a New Slider', 'b-slider'),
                        body: __('Go to <strong>bSlider &rsaquo; Add New</strong> in your WordPress admin.', 'b-slider'),
                        link: { url: `${adminUrl}post-new.php?post_type=bsb`, label: __('Add New Slider', 'b-slider') }
                    },
                    {
                        num: 2,
                        title: __('Select Source Type', 'b-slider'),
                        body: __('Pick what the slides are built from — Image, Posts, WooCommerce, Video, or Gutenberg Blocks. Social &amp; External Feeds (YouTube, Instagram, RSS, JSON) is available in Pro.', 'b-slider')
                    },
                    {
                        num: 3,
                        title: __('Select Layout Type', 'b-slider'),
                        body: __('Choose how the slides are arranged — Slider, Carousel, Grid, or Thumbnails. Pro adds a List layout.', 'b-slider')
                    },
                    {
                        num: 4,
                        title: __('Publish & Copy the Shortcode', 'b-slider'),
                        body: __('Publish the slider. In <strong>bSlider &rsaquo; All Sliders</strong>, the <strong>Shortcode</strong> column shows <code>[bsb-slider id=POST_ID]</code>. Click it to copy it to the clipboard.', 'b-slider')
                    },
                    {
                        num: 5,
                        title: __('Paste Anywhere', 'b-slider'),
                        body: __('Paste the copied shortcode (e.g. <code>[bsb-slider id=2400]</code>) into any post, page, widget area, or block using the <strong>Shortcode</strong> block.', 'b-slider')
                    }
                ]
            },
            {
                key: 'elementor',
                label: __('Elementor', 'b-slider'),
                icon: elementorTabIcon,
                steps: [
                    {
                        num: 1,
                        title: __('Create a Slider', 'b-slider'),
                        body: __('Go to <strong>bSlider &rsaquo; Add New</strong>, build your slider, then publish it. Its shortcode is in the <strong>Shortcode</strong> column of <strong>bSlider &rsaquo; All Sliders</strong>.', 'b-slider'),
                        link: { url: `${adminUrl}edit.php?post_type=bsb`, label: __('All Sliders', 'b-slider') }
                    },
                    {
                        num: 2,
                        title: __('Add a Shortcode Widget', 'b-slider'),
                        body: __('Open the Elementor editor on any page. Search for the <strong>Shortcode</strong> widget and drag it to your desired location on the canvas.', 'b-slider')
                    },
                    {
                        num: 3,
                        title: __('Enter & Preview', 'b-slider'),
                        body: __('Type <code>[bsb-slider id=YOUR_ID]</code> into the widget\'s Shortcode field (replace <em>YOUR_ID</em> with your slider\'s ID) and click <strong>Preview</strong> to see the slider.', 'b-slider')
                    }
                ]
            },
            {
                key: 'php',
                label: __('Theme / PHP', 'b-slider'),
                icon: phpTabIcon,
                steps: [
                    {
                        num: 1,
                        title: __('Create a Slider', 'b-slider'),
                        body: __('Go to <strong>bSlider &rsaquo; Add New</strong>, build your slider, then publish it. Its ID is in the shortcode shown in the <strong>Shortcode</strong> column of <strong>bSlider &rsaquo; All Sliders</strong>.', 'b-slider'),
                        link: { url: `${adminUrl}edit.php?post_type=bsb`, label: __('All Sliders', 'b-slider') }
                    },
                    {
                        num: 2,
                        title: __('Open Your Template', 'b-slider'),
                        body: __('Open the theme template file where you want to display the posts block — for example <code>single.php</code>, <code>page.php</code>, or a custom template part.', 'b-slider')
                    },
                    {
                        num: 3,
                        title: __('Render via do_shortcode', 'b-slider'),
                        body: __('Add <code>&lt;?php echo do_shortcode(\'[bsb-slider id=YOUR_ID]\'); ?&gt;</code> in your template (replace <em>YOUR_ID</em> with your actual post ID) to render the block on the front end.', 'b-slider')
                    }
                ]
            }
        ]
    },
    changelogs: [
        {
            version: '2.2.1 - 10 September, 2026',
            type: 'new',
            list: [
                '<strong>New</strong> Image, post and product slides open in a lightbox on click, as one gallery with arrows, swipe and keyboard.',
                '<strong>New</strong> Caption under the picture — image caption, slide title, or post or product title — with colour, background, margin and alignment.',
                '<strong>New</strong> Lightbox toolbar switches: counter, thumbnail strip, zoom, slideshow, fullscreen, rotate, flip and download.',
                '<strong>New</strong> Backdrop colour and opacity.',
            ]
        },
        {
            version: '2.2.0 - 9 September, 2026',
            type: 'new',
            list: [
                '<strong>New</strong> Gutenberg Blocks source — build every slide from real WordPress blocks instead of a fixed title, image and button;',
                '<strong>New</strong> Layer animations on any block inside a slide, with entry effects, preset delays and a per-slide stagger;',
                '<strong>New</strong> Loop animations that keep a layer moving after it arrives — Pulse and Bounce;',
                '<strong>New</strong> Hover and click actions on a layer — grow, lift or fade on hover; open a link, scroll to a section, or move the slider on click;',
                '<strong>New</strong> Visual Timeline panel showing every animated layer on one scale, with the delay editable in place;',
                '<strong>New</strong> Typography panel on text layers, Google Fonts included;',
                '<strong>New</strong> Responsive panel — hide a layer on desktop, tablet or mobile, or let it show without animating;',
                '<strong>New</strong> Per-slide background, overlay, border, corner radius, padding and content alignment;',
                '<strong>New</strong> Empty slides offer Heading, Image, Button and Two columns as one-click starting points;',
                '<strong>New</strong> Tutorial video for the Gutenberg Blocks source, linked under the Source Type tiles and on an empty slide;',
                '<strong>New</strong> Gutenberg demo tab in the dashboard, with eight block-built slider layouts;',
            ]
        },
        {
            version: '2.0.10 - 5 April 2026',
            type: 'new',
            list: [
                '<strong>New</strong> Added a new modern dashboard.',
            ]
        },
        {
            version: '2.0.9 - 14 Mar 2026',
            type: 'new',
            list: [
                '<strong>New</strong> The free plugin now supports shortcodes.',
            ]
        },
        {
            version: '2.0.8 - 22 Jan, 2026',
            type: 'update',
            list: [
                '<strong>Update</strong> There were some minor issues with the title and the query, but I have resolved them.',
            ]
        },
        {
            version: '2.0.7 - 18 Jan, 2026',
            type: 'update',
            list: [
                '<strong>Update</strong> Patchstack ( Cross Site Scripting) problem solved;',
            ]
        },
        {
            version: '2.0.3 - 18 Sept, 2025',
            type: 'update',
            list: [
                '<strong>Update</strong> Solved the image max-width and margin;',
            ]
        },
        {
            version: '2.0.2 - 23 Aug, 2025',
            type: 'update',
            list: [
                '<strong>Update</strong> Resolved the conflict between Modula Image Gallery and bSlider;',
            ]
        },
        {
            version: '2.0.1 - 12 Aug, 2025',
            type: 'update',
            list: [
                '<strong>Update</strong> Resolved all security vulnerabilities identified by Wordfence;',
            ]
        },
        {
            version: '2.0.0 - 9 Aug, 2025',
            type: 'update',
            list: [
                '<strong>Update</strong> Fixed missing authorization check that allowed authenticated users (admin) to install arbitrary plugins;',
            ]
        }

    ],
    changelogsLimit: 6,
    changelogsReadMoreLabel: __('View More Changelogs', 'b-slider'),
});
