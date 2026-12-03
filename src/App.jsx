import { NavLink, Route, Routes } from 'react-router-dom'
import Estimator from './pages/Estimator.jsx'
import Method from './pages/Method.jsx'
import NotFound from './pages/NotFound.jsx'

const version = import.meta.env.VITE_APP_VERSION || 'local'

export default function App() {
  return (
    <div className="shell">
      <header className="masthead">
        <NavLink to="/" className="brand">
          <span className="brand-mark" aria-hidden="true" />
          Coverage Compass
        </NavLink>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Estimate
          </NavLink>
          <NavLink to="/how-it-works">How it works</NavLink>
        </nav>
      </header>

      <main id="content">
        <Routes>
          <Route path="/" element={<Estimator />} />
          <Route path="/how-it-works" element={<Method />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <footer className="footer">
        <p>
          An educational estimate, not financial advice. Speak with a licensed adviser before buying
          cover.
        </p>
        <p className="build">Build {version.slice(0, 7)}</p>
      </footer>
    </div>
  )
}
