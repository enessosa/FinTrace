import { Link } from 'react-router'

function NotFoundPage() {
  return (
    <div className="box__empty">
      <h1>404</h1>
      <p>Diese Seite gibt es nicht.</p>
      <Link to="/">Zur Übersicht</Link>
    </div>
  )
}

export default NotFoundPage
