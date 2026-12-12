/** Static Grok Bot identity selection, not an account/avatar lookup. */
export default function Bot({ kind }: { kind: number }) {
  return <img className="bot" src={'/grok-bot/icon-' + kind + '.png'} width="184" height="184" alt="" />
}
