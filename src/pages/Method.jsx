import { Link } from 'react-router-dom'

export default function Method() {
  return (
    <article className="prose">
      <h1>How the estimate works</h1>
      <p>
        Coverage Compass uses a needs-based method, the same starting point many advisers use before
        refining a recommendation.
      </p>
      <p>
        First it works out what your family would need if your income stopped: your annual income
        multiplied by the years they’d rely on it, plus any debts you’d want cleared, plus education
        costs for each child.
      </p>
      <p>
        Then it subtracts what’s already in place: existing life cover, including cover inside your
        super, and your savings and investments. What remains is the gap.
      </p>
      <p>
        The estimate ignores tax, inflation, investment returns on a payout and ongoing costs like
        childcare. A licensed adviser can account for those and for the type of cover that suits
        you.
      </p>
      <p>
        <Link to="/">Back to the estimate</Link>
      </p>
    </article>
  )
}
