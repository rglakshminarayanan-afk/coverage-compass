import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <article className="prose">
      <h1>This page doesn’t exist</h1>
      <p>
        The link may be out of date. <Link to="/">Go to the estimate</Link> to start again.
      </p>
    </article>
  )
}
