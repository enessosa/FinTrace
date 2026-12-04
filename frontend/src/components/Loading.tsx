import { Spinner } from '@primer/react'

function Loading({ label = 'Lädt …' }: { label?: string }) {
  return (
    <div className="box__empty" role="status">
      <Spinner size="medium" srText={null} /> <div>{label}</div>
    </div>
  )
}

export default Loading
