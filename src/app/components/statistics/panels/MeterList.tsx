import React from "react";

interface IMeterList {
  title: string;
  rows: { id: string; label: string; value: number }[];
}

/* a name, a bar and a number a row: all bars share one scale */
const MeterList = ({ title, rows }: IMeterList) => {
  const most = Math.max(1, ...rows.map(({ value }) => value));

  return (
    <section className="meter-list">
      <h3>{title}</h3>
      <dl>
        {rows.map(({ id, label, value }) => (
          <div className="meter" key={id}>
            <dt>{label}</dt>
            <dd>
              <span className="meter-track" aria-hidden="true">
                <span
                  className="meter-bar"
                  style={{ width: `${(value / most) * 100}%` }}
                />
              </span>
              <span className="meter-value">{value}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

export default MeterList;
