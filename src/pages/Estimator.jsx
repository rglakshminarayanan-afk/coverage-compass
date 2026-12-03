import { useMemo, useState } from 'react'
import { DEFAULTS, estimateCover, formatAUD } from '../lib/estimate.js'

const NEEDS = [
  { name: 'income', label: 'Annual income', hint: 'Before tax', money: true, step: 1000 },
  {
    name: 'years',
    label: 'Years to replace income',
    hint: 'For example, until your youngest finishes school',
    step: 1,
  },
  {
    name: 'debts',
    label: 'Debts to clear',
    hint: 'Mortgage, car and personal loans',
    money: true,
    step: 1000,
  },
  { name: 'children', label: 'Children', step: 1 },
  { name: 'educationPerChild', label: 'Education per child', money: true, step: 1000 },
]

const IN_PLACE = [
  {
    name: 'existingCover',
    label: 'Existing life cover',
    hint: 'Include cover held inside your super',
    money: true,
    step: 1000,
  },
  { name: 'savings', label: 'Savings and investments', money: true, step: 1000 },
]

const SEGMENTS = [
  { key: 'income', label: 'Income replacement' },
  { key: 'debts', label: 'Debts' },
  { key: 'education', label: 'Education' },
]

function Field({ field, value, onChange }) {
  const id = `f-${field.name}`
  const hintId = field.hint ? `${id}-hint` : undefined
  return (
    <div className="field">
      <label htmlFor={id}>{field.label}</label>
      {field.hint && (
        <p id={hintId} className="hint">
          {field.hint}
        </p>
      )}
      <div className={field.money ? 'input money' : 'input'}>
        {field.money && <span aria-hidden="true">$</span>}
        <input
          id={id}
          name={field.name}
          type="number"
          inputMode="numeric"
          min="0"
          step={field.step}
          value={value}
          aria-describedby={hintId}
          onChange={(e) => onChange(field.name, e.target.value)}
        />
      </div>
    </div>
  )
}

export default function Estimator() {
  const [values, setValues] = useState(DEFAULTS)
  const result = useMemo(() => estimateCover(values), [values])
  const update = (name, value) => setValues((v) => ({ ...v, [name]: value }))

  const pct = (n) => (result.need > 0 ? (n / result.need) * 100 : 0)
  const coveredPct = Math.min(100, pct(result.have))

  return (
    <div className="estimator">
      <section className="intro">
        <h1>How much life cover would your family need?</h1>
        <p>
          Enter what your family relies on and what you already have. The gap is the cover worth
          discussing with an adviser.
        </p>
      </section>

      <form className="inputs" onSubmit={(e) => e.preventDefault()}>
        <fieldset>
          <legend>What your family would need</legend>
          {NEEDS.map((f) => (
            <Field key={f.name} field={f} value={values[f.name]} onChange={update} />
          ))}
        </fieldset>
        <fieldset>
          <legend>What’s already in place</legend>
          {IN_PLACE.map((f) => (
            <Field key={f.name} field={f} value={values[f.name]} onChange={update} />
          ))}
        </fieldset>
        <button type="button" className="reset" onClick={() => setValues(DEFAULTS)}>
          Reset to example
        </button>
      </form>

      <aside className="result" aria-live="polite">
        <h2>Your cover gap</h2>
        <p className="gap" data-testid="gap">
          {formatAUD(result.gap)}
        </p>
        <p className="gap-note">
          {result.gap === 0
            ? 'What you have already meets the estimated need.'
            : `Your family would need ${formatAUD(result.need)}. You have ${formatAUD(result.have)} in place.`}
        </p>

        <div className="bars" aria-hidden="true">
          <div className="bar">
            {SEGMENTS.map((s) => (
              <span
                key={s.key}
                className={`seg seg-${s.key}`}
                style={{ width: `${pct(result.parts[s.key])}%` }}
              />
            ))}
          </div>
          <div className="bar">
            <span className="seg seg-have" style={{ width: `${coveredPct}%` }} />
            <span className="seg seg-gap" style={{ width: `${100 - coveredPct}%` }} />
          </div>
        </div>

        <dl className="breakdown">
          {SEGMENTS.map((s) => (
            <div key={s.key}>
              <dt>
                <span className={`swatch seg-${s.key}`} aria-hidden="true" />
                {s.label}
              </dt>
              <dd>{formatAUD(result.parts[s.key])}</dd>
            </div>
          ))}
          <div>
            <dt>
              <span className="swatch seg-have" aria-hidden="true" />
              Already in place
            </dt>
            <dd>{formatAUD(result.have)}</dd>
          </div>
          <div>
            <dt>
              <span className="swatch seg-gap" aria-hidden="true" />
              Gap
            </dt>
            <dd>{formatAUD(result.gap)}</dd>
          </div>
        </dl>
      </aside>
    </div>
  )
}
