import Sidebar from "./components/Sidebar";

function App() {
  return (
    <div className="font-app flex h-screen w-full min-w-0 overflow-hidden bg-[var(--color-bg)]">
      <Sidebar />
      <main
        className="min-w-0 flex-1 bg-[var(--color-bg)]"
        aria-label="Konten utama"
      />
    </div>
  );
}

export default App;
