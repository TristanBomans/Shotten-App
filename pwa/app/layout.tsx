import type { Metadata, Viewport } from 'next';
import { DM_Sans } from 'next/font/google';
import './globals.css';
import ServiceWorkerRegistration from '@/components/ServiceWorkerRegistration';
import TeamTitle from '@/components/TeamTitle';
import InlineScript from '@/components/InlineScript';

const dmSans = DM_Sans({
    subsets: ['latin'],
    variable: '--font-dm-sans',
});

export const metadata: Metadata = {
    title: 'Shotten - Team Tracker',
    description: 'Track your weekly futsal team attendance',
    appleWebApp: {
        capable: true,
        statusBarStyle: 'black-translucent',
        title: 'Shotten',
    },
    ...(process.env.NEXT_PUBLIC_APP_ICON_URL
        ? { icons: { icon: process.env.NEXT_PUBLIC_APP_ICON_URL } }
        : {}),
};

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    viewportFit: 'cover',
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="nl" suppressHydrationWarning className={dmSans.variable}>
            <head>
                <link rel="apple-touch-icon" href={process.env.NEXT_PUBLIC_APP_ICON_URL || '/icons/icon-192x192.png'} />
                <meta name="apple-mobile-web-app-capable" content="yes" />
                <meta name="mobile-web-app-capable" content="yes" />
                {/* Preference loader - runs before any rendering to prevent flash
                    (theme, language, reduce-motion) */}
                <InlineScript
                    html={`
                            (function() {
                                let theme = localStorage.getItem('theme');
                                if (!theme || theme === 'original') {
                                    theme = 'oled';
                                    localStorage.setItem('theme', theme);
                                }
                                document.documentElement.setAttribute('data-theme', theme);
                                const themeColors = {
                                    oled: '#000000',
                                    gray: '#161616',
                                    white: '#f2f2f6',
                                    mistral: '#000000'
                                };
                                const meta = document.querySelector('meta[name="theme-color"]');
                                const color = themeColors[theme] || '#000000';
                                if (meta) {
                                    meta.setAttribute('content', color);
                                } else {
                                    const newMeta = document.createElement('meta');
                                    newMeta.setAttribute('name', 'theme-color');
                                    newMeta.setAttribute('content', color);
                                    document.head.appendChild(newMeta);
                                }
                                var stored = localStorage.getItem('language');
                                var lang = ['en', 'nl', 'fr'].indexOf(stored) !== -1 ? stored : 'nl';
                                document.documentElement.setAttribute('lang', lang);
                                document.documentElement.setAttribute(
                                    'data-reduce-motion',
                                    localStorage.getItem('reduceMotion') === 'true' ? 'true' : 'false'
                                );
                            })();
                        `}
                />
            </head>
            <body>
                {/* Ambient Background */}
                <div className="ambient-bg" />

                {/* Tab title from team name */}
                <TeamTitle />

                {/* Main Content */}
                {children}

                {/* Service Worker */}
                <ServiceWorkerRegistration />
            </body>
        </html>
    );
}
