import '../styles/globals.css';
import { UserProvider } from '../lib/AuthContext';

export default function App({ Component, pageProps }) {
  return (
    <UserProvider>
      <Component {...pageProps} />
    </UserProvider>
  );
}
