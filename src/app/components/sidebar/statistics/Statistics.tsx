import React, { useState } from "react";

import { DIFFICULTIES } from "../../../../game/config";
import {
  Statistics as IStatisticsData,
  averageTurns,
  formatTime,
  totalGames,
} from "../../../../game/statistics";

import StatisticsDialog from "../../statistics/StatisticsDialog";

import "./Statistics.scss";

interface IStatistics {
  statistics: IStatisticsData;
}

const Statistics = ({ statistics }: IStatistics) => {
  const [openAll, setOpenAll] = useState<boolean>(false);

  return (
    <div className="statistics-container">
      <div className="stat-box">
        <span className="total-games-text">Total Games</span>
        <span className="total-games-value">{totalGames(statistics)}</span>
      </div>
      <button
        type="button"
        className="view-all unstyled-button"
        onClick={() => setOpenAll(true)}
      >
        View all
      </button>
      <StatisticsDialog isOpen={openAll} onClose={() => setOpenAll(false)} />
      <div className="difficulties">
        {DIFFICULTIES.map(({ id, label, rows, cols }) => (
          <div className={`difficulty ${id}`} key={id}>
            <div className="difficulty-header">
              <span className="difficulty-title">{label}</span>
              <span className="difficulty-turns">
                {rows}x{cols}
              </span>
            </div>
            <div className="info">
              <div className="info-box games">
                <span className="name">Games</span>
                <span className="value">{statistics[id].games}</span>
              </div>
              <div className="info-box turns">
                <span className="name">Avg turns</span>
                <span className="value">{averageTurns(statistics[id])}</span>
              </div>
              <div className="info-box time">
                <span className="name">Best time</span>
                <span className="value">
                  {formatTime(statistics[id].bestTimeMs)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Statistics;
