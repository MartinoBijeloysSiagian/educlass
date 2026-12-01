import { Route, Routes } from 'react-router-dom'
import PublicLayout from './layouts/PublicLayout.jsx'
import LandingPage from './pages/shared/LandingPage.jsx'
import ConnectionPage from './pages/shared/ConnectionPage.jsx'
import NotFoundPage from './pages/shared/NotFoundPage.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/cek-koneksi" element={<ConnectionPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
