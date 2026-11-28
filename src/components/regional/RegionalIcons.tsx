import type { CSSProperties } from 'react';
import styles from './RegionalPage.module.css';

const paths = {
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
    pin: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" /></>,
    shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" /><path d="m8 12 3 3 5-6" /></>,
    home: <><path d="m3 10 9-7 9 7v11H3V10Z" /><path d="M9 21v-8h6v8" /></>,
    building: <path d="M4 21V5h10v16m0-12h6v12M2 21h20M7 9h4m-4 4h4m-4 4h4m6-4h1m-1 4h1" />,
    leaf: <><path d="M20 3C9 2 2 7 5 15c3 8 15 3 15-12Z" /><path d="M3 22 16 8" /></>,
    phone: <path d="M5 3h4l2 5-3 2c2 4 4 6 8 8l2-3 4 2v4c-9 3-22-10-17-18Z" />,
};

export function RegionalIcon({ name, style }: { name: keyof typeof paths; style?: CSSProperties }) {
    return <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>{paths[name]}</svg>;
}
