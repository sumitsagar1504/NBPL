"use client";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
export function Charts({
  scores,
  history,
}: {
  scores: {
    name: string;
    league: number;
    win: number;
    singles: number;
    doubles: number;
  }[];
  history?: { name: string; league: number }[];
}) {
  return (
    <div className="analytics-grid">
      {[
        ["League points", "league"],
        ["Win percentage", "win"],
        ["Singles and doubles rubber wins", "singles"],
      ].map(([title, key]) => (
        <section key={key} className="card">
          <h3>{title}</h3>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={scores}>
                <CartesianGrid strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis width={34} fontSize={11} allowDecimals={false} />
                <Tooltip />
                {key === "singles" && <Legend />}
                <Bar
                  dataKey={key}
                  name={key === "singles" ? "Singles" : title}
                  fill="#245ac3"
                />
                {key === "singles" && (
                  <Bar dataKey="doubles" name="Doubles" fill="#90bd19" />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      ))}
      {history && history.length > 0 && (
        <section className="card">
          <h3>Cumulative league points</h3>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 4" />
                <XAxis dataKey="name" />
                <YAxis width={34} allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="league" stroke="#245ac3" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
    </div>
  );
}
