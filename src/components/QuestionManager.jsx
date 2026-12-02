import { useState } from 'react'
import { deleteQuestion } from '../services/quizService.js'
import ConfirmModal from './ConfirmModal.jsx'
import { EmptyState } from './DashboardParts.jsx'
import QuestionFormModal from './QuestionFormModal.jsx'

// Daftar soal untuk dosen: tambah, ubah, hapus. Jawaban benar ditandai.
export default function QuestionManager({ quizId, questions, attemptCount, onChanged }) {
  const [form, setForm] = useState(null) // null | { item }
  const [toDelete, setToDelete] = useState(null)

  const nextOrder = questions.reduce((max, q) => Math.max(max, q.sort_order ?? 0), 0) + 1
  const totalPoints = questions.reduce((sum, q) => sum + q.points, 0)

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="text-secondary small">
          {questions.length} soal · total {totalPoints} poin
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setForm({ item: null })}>
          <i className="bi bi-plus-lg me-1" />
          Tambah soal
        </button>
      </div>

      {attemptCount > 0 && (
        <div className="alert alert-warning small">
          <i className="bi bi-exclamation-triangle me-1" />
          Sudah ada {attemptCount} percobaan mahasiswa. Mengubah atau menghapus soal <strong>tidak</strong> menghitung ulang
          nilai yang sudah masuk.
        </div>
      )}

      {questions.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <EmptyState icon="bi-patch-question">Belum ada soal. Klik "Tambah soal" untuk menyusun kuis.</EmptyState>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {questions.map((question, index) => (
            <div className="card" key={question.id}>
              <div className="card-body">
                <div className="d-flex gap-2 align-items-start">
                  <div className="flex-grow-1 min-w-0">
                    <div className="text-secondary small mb-1">
                      Soal {index + 1} · {question.points} poin
                    </div>
                    <div className="pre-line fw-semibold mb-2">{question.body}</div>
                    <ul className="list-unstyled mb-0">
                      {question.options.map((option) => {
                        const correct = option.id === question.correctOptionId
                        return (
                          <li key={option.id} className={`quiz-answer-row ${correct ? 'is-correct' : ''}`}>
                            <i className={`bi ${correct ? 'bi-check-circle-fill' : 'bi-circle'} me-2`} aria-hidden="true" />
                            <span>{option.body}</span>
                            {correct && <span className="visually-hidden"> (jawaban benar)</span>}
                          </li>
                        )
                      })}
                    </ul>
                    {!question.correctOptionId && (
                      <div className="text-danger small mt-2">Soal ini belum punya kunci jawaban. Ubah soal untuk memilihnya.</div>
                    )}
                  </div>
                  <div className="d-flex flex-column flex-sm-row gap-1">
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => setForm({ item: question })}
                      aria-label={`Ubah soal ${index + 1}`}
                    >
                      <i className="bi bi-pencil" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      onClick={() => setToDelete({ question, number: index + 1 })}
                      aria-label={`Hapus soal ${index + 1}`}
                    >
                      <i className="bi bi-trash" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {form && (
        <QuestionFormModal
          quizId={quizId}
          initial={form.item}
          nextOrder={nextOrder}
          onClose={() => setForm(null)}
          onSaved={() => {
            const message = form.item ? 'Soal diperbarui.' : 'Soal ditambahkan.'
            setForm(null)
            onChanged(message)
          }}
        />
      )}

      {toDelete && (
        <ConfirmModal
          title="Hapus soal?"
          confirmLabel="Ya, hapus soal"
          danger
          onClose={() => setToDelete(null)}
          onConfirm={async () => {
            await deleteQuestion(toDelete.question.id)
            setToDelete(null)
            onChanged('Soal dihapus.')
          }}
        >
          <p className="mb-0">
            Soal {toDelete.number} beserta pilihan dan kunci jawabannya akan dihapus. Jawaban mahasiswa untuk soal ini
            ikut terhapus, tetapi nilai yang sudah tersimpan tidak berubah.
          </p>
        </ConfirmModal>
      )}
    </>
  )
}
