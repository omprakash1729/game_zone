import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';

const Home = lazy(() => import('./Home.jsx'));
const Admin = lazy(() => import('./admin/Admin.jsx'));

function Loader() {
  return (
    <div className="grid min-h-svh place-items-center bg-ink">
      <span className="font-hud text-xs tracking-[0.4em] text-mute">LOADING<span className="blink">_</span></span>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<Loader />}>
      <Routes>
        <Route path="/admin/*" element={<Admin />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </Suspense>
  );
}
