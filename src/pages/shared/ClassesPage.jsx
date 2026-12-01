import { useAuth } from '../../context/AuthContext.jsx'
import LecturerClasses from '../lecturer/LecturerClasses.jsx'
import StudentClasses from '../student/StudentClasses.jsx'

// /kelas menampilkan halaman sesuai peran
export default function ClassesPage() {
  const { profile } = useAuth()
  return profile.role === 'dosen' ? <LecturerClasses /> : <StudentClasses />
}
