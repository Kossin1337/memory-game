import { App } from "./App";
import { WalletProvider } from "./components/wallet/WalletContext";

export default function Home() {
  return (
    <WalletProvider>
      <App />
    </WalletProvider>
  );
}
