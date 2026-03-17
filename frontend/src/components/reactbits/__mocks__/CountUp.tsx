// Test mock for CountUp — renders the target number as plain text
export default function CountUp({ to, className = '' }: { to: number; from?: number; className?: string; [key: string]: unknown }) {
  return <span className={className}>{to}</span>
}
