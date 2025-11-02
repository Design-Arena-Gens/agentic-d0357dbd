import './globals.css';

export const metadata = {
  title: 'Expense Tracker',
  description: 'Track your expenses quickly and privately',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
