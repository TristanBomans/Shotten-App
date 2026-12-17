import type { Metadata, Viewport } from 'next';
import { DM_Sans } from 'next/font/google';
import './globals.css';
import ServiceWorkerRegistration from '@/components/ServiceWorkerRegistration';
import TeamTitle from '@/components/TeamTitle';
import InlineScript from '@/components/InlineScript';
import {
    COMPACT_SCREEN_QUERY,
    DM_SANS_VARIABLE_STORAGE_KEY,
    TEXT_SIZE_BASE_PX,
    TEXT_SIZE_COMPACT_BASE_PX,
    TEXT_SIZE_MAX,
    TEXT_SIZE_MIN,
    TEXT_SIZE_STORAGE_KEY,
} from '@/lib/appearance';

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
        <html lang="en" suppressHydrationWarning className={dmSans.variable}>
            <head>
                <link rel="apple-touch-icon" href={process.env.NEXT_PUBLIC_APP_ICON_URL || '/icons/icon-192x192.png'} />
                <meta name="apple-mobile-web-app-capable" content="yes" />
                <meta name="mobile-web-app-capable" content="yes" />
                {/* Theme loader - runs before any rendering to prevent flash */}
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
                                    white: '#f2f2f6'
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
                            })();
                        `}
                />
                {/* Apply optional typography preferences before the first paint. */}
                <InlineScript
                    html={`
                            (function() {
                                try {
                                    var root = document.documentElement;
                                    var dmSansVariable = localStorage.getItem('${DM_SANS_VARIABLE_STORAGE_KEY}') === 'true';
                                    if (dmSansVariable) {
                                        root.setAttribute('data-font', 'dm-sans-variable');
                                    } else {
                                        root.removeAttribute('data-font');
                                    }
                                    var step = Number(localStorage.getItem('${TEXT_SIZE_STORAGE_KEY}')) || 0;
                                    if (!Number.isFinite(step)) step = 0;
                                    step = Math.max(${TEXT_SIZE_MIN}, Math.min(${TEXT_SIZE_MAX}, Math.round(step)));
                                    var base = dmSansVariable && matchMedia('${COMPACT_SCREEN_QUERY}').matches ? ${TEXT_SIZE_COMPACT_BASE_PX} : ${TEXT_SIZE_BASE_PX};
                                    if (step === 0) {
                                        root.style.removeProperty('--text-scale');
                                    } else {
                                        root.style.setProperty('--text-scale', String((base + step) / base));
                                    }
                                } catch (e) {}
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
