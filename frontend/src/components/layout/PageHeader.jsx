export default function PageHeader({ title, description }) {
  return (
    <div>
      <h1 className="text-2xl font-medium">{title}</h1>
      <p className="mt-1 text-muted">{description}</p>
    </div>
  )
}
