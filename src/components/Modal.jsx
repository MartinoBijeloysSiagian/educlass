import { useEffect, useId } from 'react'
import '../styles/classes.css'

// Dialog sederhana (tanpa JavaScript Bootstrap). Jika onSubmit diberikan, isinya dibungkus <form>.
export default function Modal({ title, onClose, onSubmit, busy = false, footer, children }) {
  const titleId = useId()

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('modal-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('modal-open')
    }
  }, [onClose, busy])

  const Wrapper = onSubmit ? 'form' : 'div'
  const wrapperProps = onSubmit
    ? { onSubmit, noValidate: true, className: 'modal-content' }
    : { className: 'modal-content' }

  return (
    <>
      <div className="modal-backdrop fade show" />
      <div
        className="modal fade show d-block"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busy) onClose()
        }}
      >
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable">
          <Wrapper {...wrapperProps}>
            <div className="modal-header">
              <h2 className="modal-title h5" id={titleId}>
                {title}
              </h2>
              <button type="button" className="btn-close" aria-label="Tutup" onClick={onClose} disabled={busy} />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </Wrapper>
        </div>
      </div>
    </>
  )
}
