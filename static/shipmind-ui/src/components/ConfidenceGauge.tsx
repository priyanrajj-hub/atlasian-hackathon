import React from 'react';
import type { DeliveryConfidenceReport } from '../types';
import { StatusLozenge } from './StatusLozenge';

export function ConfidenceGauge({ confidence }: { confidence: DeliveryConfidenceReport }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, confidence.score)) / 100;
  const strokeDashoffset = circumference * (1 - pct);

  const color =
    confidence.score >= 85
      ? '#1F845A'
      : confidence.score >= 65
        ? '#0C66E4'
        : confidence.score >= 45
          ? '#E56910'
          : '#C9372C';

  return (
    <div className="card">
      <div className="card-title">
        <span>Delivery Confidence Index</span>
        <StatusLozenge status={confidence.band} />
      </div>

      <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
        <svg width="132" height="132" viewBox="0 0 132 132" aria-label={`Delivery confidence score ${confidence.score} out of 100`}>
          <circle
            cx="66"
            cy="66"
            r={radius}
            fill="none"
            stroke="#EBECF0"
            strokeWidth="12"
          />
          <circle
            cx="66"
            cy="66"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="12"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            transform="rotate(-90 66 66)"
          />
          <text
            x="66"
            y="64"
            textAnchor="middle"
            fontSize="26"
            fontWeight="700"
            fill="#172B4D"
          >
            {confidence.score}
          </text>
          <text
            x="66"
            y="84"
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#626F86"
          >
            / 100
          </text>
        </svg>

        <div style={{ flex: 1, minWidth: 240 }}>
          <p style={{ margin: '0 0 10px', color: '#44546F', fontSize: 13 }}>
            {confidence.methodologySummary}
          </p>
          <div className="stack-sm">
            {confidence.deductions.map((d) => (
              <div key={d.category} style={{ fontSize: 12.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                  <span style={{ fontWeight: 600, color: '#172B4D' }}>
                    {d.label} ({d.count})
                  </span>
                  <span className="mono" style={{ color: d.actualDeduction > 0 ? '#AE2E24' : '#216E4E', fontWeight: 600 }}>
                    -{d.actualDeduction} pts
                  </span>
                </div>
                <div
                  style={{
                    height: 6,
                    background: '#F1F2F4',
                    borderRadius: 4,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, (d.actualDeduction / d.cappedMaxDeduction) * 100)}%`,
                      height: '100%',
                      background: d.actualDeduction > 0 ? color : '#7EE2B8',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <p
        style={{
          margin: '12px 0 0',
          paddingTop: 10,
          borderTop: '1px solid #DFE1E6',
          fontSize: 11.5,
          color: '#626F86',
        }}
      >
        {confidence.disclaimer}
      </p>
    </div>
  );
}
