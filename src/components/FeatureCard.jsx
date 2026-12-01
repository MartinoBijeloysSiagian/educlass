export default function FeatureCard({ icon, title, text }) {
  return (
    <div className="card h-100 feature-card">
      <div className="card-body">
        <i className={`bi ${icon} feature-icon`} />
        <h3 className="h5 mt-3">{title}</h3>
        <p className="text-secondary mb-0">{text}</p>
      </div>
    </div>
  )
}
