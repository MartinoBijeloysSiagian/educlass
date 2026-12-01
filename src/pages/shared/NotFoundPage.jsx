import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="container py-5 text-center">
      <h1 className="h3">Halaman tidak ditemukan</h1>
      <Link className="btn btn-primary mt-3" to="/">
        Kembali ke beranda
      </Link>
    </div>
  )
}
