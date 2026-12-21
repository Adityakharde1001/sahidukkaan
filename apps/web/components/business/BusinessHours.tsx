"use client";

import type { OperatingHours } from "@/types/business";
import { getOpenStatus } from "./BusinessHeader";

interface BusinessHoursProps {
  hours: OperatingHours[];
}

const dayOrder = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

const dayDisplayNames: Record<string, string> = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
};

const dayIndexMap: Record<number, string> = {
  0: "SUNDAY",
  1: "MONDAY",
  2: "TUESDAY",
  3: "WEDNESDAY",
  4: "THURSDAY",
  5: "FRIDAY",
  6: "SATURDAY",
};

function format12Hour(timeStr: string): string {
  if (!timeStr) return "";
  const [h, m] = timeStr.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  const minStr = m ? `:${String(m).padStart(2, "0")}` : ":00";
  return `${hour12}${minStr} ${ampm}`;
}

export default function BusinessHours({ hours = [] }: BusinessHoursProps) {
  if (!hours || hours.length === 0) {
    return (
      <article className="detail-card business-hours-card">
        <div className="card-header">
          <h2 className="card-title">Operating Hours</h2>
        </div>
        <p className="text-muted">Operating hours are not specified. Contact the business directly.</p>
      </article>
    );
  }

  const sortedHours = [...hours].sort(
    (a, b) => dayOrder.indexOf(a.dayOfWeek) - dayOrder.indexOf(b.dayOfWeek)
  );

  const now = new Date();
  const todayDayName = dayIndexMap[now.getDay()];
  const status = getOpenStatus(hours);

  return (
    <article className="detail-card business-hours-card">
      <div className="card-header">
        <h2 className="card-title">Operating Hours</h2>
        <span className={`card-badge-status ${status.isOpen ? "is-open" : "is-closed"}`}>
          <span className="status-dot" aria-hidden="true" />
          {status.label}
        </span>
      </div>

      <div className="hours-table" role="table" aria-label="Weekly opening hours">
        {sortedHours.map((item) => {
          const isToday = item.dayOfWeek === todayDayName;

          return (
            <div
              key={item.id || item.dayOfWeek}
              className={`hours-row ${isToday ? "is-today" : ""}`}
              role="row"
            >
              <div className="hours-day" role="cell">
                <span>{dayDisplayNames[item.dayOfWeek] || item.dayOfWeek}</span>
                {isToday && <span className="today-pill">Today</span>}
              </div>
              <div className="hours-time" role="cell">
                {item.isClosed ? (
                  <span className="time-closed">Closed</span>
                ) : (
                  <span className="time-range">
                    {format12Hour(item.openTime)} – {format12Hour(item.closeTime)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}
