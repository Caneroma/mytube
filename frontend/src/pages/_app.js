import '../styles/globals.css';
import { UserProvider } from '../lib/AuthContext';
import { ThemeProvider } from '../lib/ThemeContext';

export default function App({ Component, pageProps }) {
  return (
    <ThemeProvider>
      <UserProvider>
        <Component {...pageProps} />
      </UserProvider>
    </ThemeProvider>
  );
}
