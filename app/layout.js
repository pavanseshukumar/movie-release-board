import './globals.css';

export const metadata = {
  title: 'Movie release board',
  description: 'New movies in India, day by day, in theatres and on every OTT app.',
};
export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Antonio:wght@600;700&family=Barlow:wght@400;500;600&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
