import { Link } from 'react-router-dom'
import FeatureCard from '../../components/FeatureCard.jsx'

// Teks pengenalan aplikasi (bukan data kelas; data kelas berasal dari Supabase)
const modes = [
  { icon: 'bi-camera-video', title: 'Online Synchronous', text: 'Tatap maya langsung sesuai jadwal pertemuan.' },
  { icon: 'bi-journal-text', title: 'Online Asynchronous', text: 'Materi, video, forum, kuis, dan tugas secara mandiri.' },
  { icon: 'bi-people', title: 'Face-to-Face', text: 'Aktivitas tatap muka di ruang kelas.' },
]

export default function LandingPage() {
  return (
    <>
      <section className="hero py-5">
        <div className="container py-4 text-center">
          <h1 className="display-5 fw-bold">Belajar terpadu dalam satu kelas</h1>
          <p className="lead mx-auto hero-text">
            EDUCLASS LMS menghubungkan dosen dan mahasiswa untuk menjalankan mini-course Blended Learning.
          </p>
          <Link className="btn btn-light btn-lg" to="/cek-koneksi">
            <i className="bi bi-plug me-2" />
            Cek koneksi Supabase
          </Link>
        </div>
      </section>
      <section className="container py-5">
        <h2 className="h4 text-center mb-4">Tiga mode pembelajaran</h2>
        <div className="row g-3">
          {modes.map((mode) => (
            <div className="col-12 col-md-4" key={mode.title}>
              <FeatureCard {...mode} />
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
