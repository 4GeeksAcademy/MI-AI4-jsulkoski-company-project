import React from 'react'
import './MetricsCard.css'

interface MetricsCardProps {
  title: string
  value: number
  subtitle?: string
}

export default function MetricsCard({ title, value, subtitle }: MetricsCardProps) {
  return (
    <div className="metrics-card">
      <h3 className="card-title">{title}</h3>
      <p className="card-value">{value}</p>
      {subtitle && <p className="card-subtitle">{subtitle}</p>}
    </div>
  )
}
